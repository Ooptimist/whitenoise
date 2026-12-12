"""Real HTTPS/signature/fallback tests using ephemeral keys and process-local TLS trust.

No application is installed, no Windows trust store is modified, and no production
signing key or public update endpoint is used by default. The optional
--production-signatures mode verifies real local release artifacts and signs
only the temporary patch with the existing release key; nothing is published.
"""
import datetime
import argparse
import http.server
import ipaddress
import json
import os
import pathlib
import random
import ssl
import subprocess
import tempfile
import threading

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.x509.oid import NameOID
from delta_updates import create_delta

ROOT = pathlib.Path(__file__).resolve().parents[1]
cli = ROOT / "node_modules/@tauri-apps/cli/tauri.js"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--base', type=pathlib.Path)
    parser.add_argument('--target', type=pathlib.Path)
    parser.add_argument('--production-signatures', action='store_true')
    args = parser.parse_args()
    if bool(args.base) != bool(args.target):
        parser.error('--base and --target must be supplied together')
    if args.production_signatures and not args.base:
        parser.error('--production-signatures requires real --base and --target installers')
    with tempfile.TemporaryDirectory(prefix="whitenoise-delta-test-") as name:
        folder = pathlib.Path(name)
        key = folder / "test-signing.key"
        env = os.environ.copy()
        for variable in ["HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY", "TAURI_SIGNING_PRIVATE_KEY", "TAURI_SIGNING_PRIVATE_KEY_PATH"]:
            env.pop(variable, None)
        env["TAURI_SIGNING_PRIVATE_KEY_PASSWORD"] = ""
        if not args.production_signatures:
            result = subprocess.run(["node", str(cli), "signer", "generate", "--ci", "--write-keys", str(key)],
                                    cwd=ROOT, env=env, capture_output=True)
            if result.returncode:
                raise RuntimeError("Ephemeral test signing key generation failed")
        def sign(path):
            result = subprocess.run(["node", str(cli), "signer", "sign", "--private-key-path", str(key), str(path)],
                                    cwd=ROOT, env=env, capture_output=True)
            if result.returncode:
                raise RuntimeError("Test signing failed")
            return pathlib.Path(str(path) + ".sig").read_text(encoding="utf-8").strip()
        base = args.base.read_bytes() if args.base else random.Random(42).randbytes(2 * 1024 * 1024)
        target = bytearray(args.target.read_bytes()) if args.target else bytearray(base)
        if not args.target:
            target[200:220] = b"updated-application!".ljust(20, b" ")
        base_path, target_path, patch_path = (folder / n for n in ["base.exe", "target.exe", "patch.zst"])
        base_path.write_bytes(base); target_path.write_bytes(target)
        spec = create_delta(base_path, target_path, patch_path)
        assert spec is not None
        if args.production_signatures:
            from release_signing import sign_file
            config = json.loads((ROOT / 'src-tauri/tauri.conf.json').read_text(encoding='utf-8'))
            (folder / 'test-signing.key.pub').write_text(config['plugins']['updater']['pubkey'], encoding='utf-8')
            full_signature = pathlib.Path(str(args.target) + '.sig').read_text(encoding='utf-8').strip()
            base_signature = pathlib.Path(str(args.base) + '.sig').read_text(encoding='utf-8').strip()
            patch_signature = sign_file(patch_path)
        else:
            full_signature, base_signature, patch_signature = sign(target_path), sign(base_path), sign(patch_path)
        requests = []
        class Handler(http.server.BaseHTTPRequestHandler):
            def log_message(self, *_):
                pass
            def do_GET(self):
                requests.append(self.path)
                kind, case = self.path.strip('/').split('/', 1)
                if kind == "manifest":
                    delta = {**spec, "url": endpoint + "/patch/" + case, "signature": patch_signature}
                    if case == "wrong-target-hash": delta["target_sha256"] = "0" * 64
                    platform = {"url": endpoint + "/full/" + case,
                                "signature": base_signature if case == "bad-target-signature" else full_signature}
                    if case != "legacy": platform["size"] = len(target)
                    if case != "legacy": platform["deltas"] = {"0.3.0": delta}
                    data = json.dumps({"version": "0.3.1", "platforms": {"windows-x86_64": platform}}).encode()
                elif kind == "patch":
                    if case == "missing-patch": self.send_error(404); return
                    data = patch_path.read_bytes()
                    if case == "corrupt-patch": data = bytes([data[0] ^ 1]) + data[1:]
                elif kind == "full": data = bytes(target)
                else: self.send_error(404); return
                self.send_response(200); self.send_header("Content-Length", str(len(data))); self.end_headers()
                if kind == "full" and case == "cancel":
                    import time
                    try:
                        for start in range(0, len(data), 64 * 1024):
                            self.wfile.write(data[start:start + 64 * 1024]); self.wfile.flush()
                            time.sleep(.01)
                    except (ConnectionError, OSError):
                        pass  # Cancellation must close only this test download.
                else:
                    self.wfile.write(data)
        private = rsa.generate_private_key(public_exponent=65537, key_size=2048)
        subject = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "localhost")])
        now = datetime.datetime.now(datetime.timezone.utc)
        cert = (x509.CertificateBuilder().subject_name(subject).issuer_name(subject).public_key(private.public_key())
                .serial_number(x509.random_serial_number()).not_valid_before(now-datetime.timedelta(days=1))
                .not_valid_after(now+datetime.timedelta(days=2))
                .add_extension(x509.SubjectAlternativeName([x509.DNSName("localhost"), x509.IPAddress(ipaddress.ip_address("127.0.0.1"))]), False)
                .add_extension(x509.BasicConstraints(ca=True, path_length=None), True).sign(private, hashes.SHA256()))
        (folder / "test-ca.pem").write_bytes(cert.public_bytes(serialization.Encoding.PEM))
        (folder / "test-tls.key").write_bytes(private.private_bytes(serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        context.load_cert_chain(folder / "test-ca.pem", folder / "test-tls.key")
        server.socket = context.wrap_socket(server.socket, server_side=True)
        endpoint = f"https://127.0.0.1:{server.server_address[1]}"
        (folder / "server.json").write_text(json.dumps({"endpoint": endpoint}), encoding="utf-8")
        threading.Thread(target=server.serve_forever, daemon=True).start()
        env["WHITENOISE_DELTA_FIXTURES"] = str(folder)
        try:
            subprocess.run(["cargo", "test", "--manifest-path", str(ROOT / "src-tauri/Cargo.toml"),
                            "signed_https_incremental_and_fallback", "--", "--ignored", "--nocapture"], cwd=ROOT, env=env, check=True)
        finally:
            server.shutdown(); server.server_close()
        assert "/full/normal" not in requests
        for case in ["wrong-base", "missing-base", "legacy"]:
            assert "/patch/" + case not in requests
        print(f"HTTPS integration passed: {spec['patch_size']} delta bytes / {spec['target_size']} full bytes")


if __name__ == "__main__":
    main()

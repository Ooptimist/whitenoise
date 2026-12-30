fn main() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("windows") {
        println!("cargo:rerun-if-changed=../tools/native_deps.py");
        println!("cargo:rerun-if-changed=src/native_gles.cpp");
        println!("cargo:rerun-if-changed=src/operations.h");
        println!("cargo:rerun-if-changed=src/special.h");
        println!("cargo:rerun-if-changed=../src/55c_festivals.js");
        let deps = "../tools/out/gles";
        assert!(std::process::Command::new("python")
            .arg("../tools/native_deps.py")
            .status()
            .unwrap()
            .success());
        let mut js = cc::Build::new();
        for file in ["quickjs.c", "libregexp.c", "libunicode.c", "dtoa.c"] {
            js.file(format!("{deps}/js/{file}"));
        }
        js.define("WIN32_LEAN_AND_MEAN", None)
            .flag("/std:c11")
            .flag("/experimental:c11atomics")
            .warnings(false)
            .opt_level(2)
            .compile("native_js");
        cc::Build::new()
            .cpp(true)
            .flag("/std:c++17")
            .flag("/EHsc")
            .include(deps)
            .file("src/native_gles.cpp")
            .compile("native_gles");
        println!("cargo:rerun-if-changed=src/shadow_d3d11.cpp");
        cc::Build::new()
            .cpp(true)
            .file("src/shadow_d3d11.cpp")
            .compile("scene_gpu");
        println!("cargo:rustc-link-lib=d3d11");
        println!("cargo:rustc-link-lib=dxgi");
        println!("cargo:rustc-link-lib=d3dcompiler");
    }
    tauri_build::build()
}

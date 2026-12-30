//! Bounded, gapless MP3 decoding for bundled loops. No I/O on the device thread.
use rubato::{FftFixedInOut, Resampler};
use std::{collections::VecDeque, io::Cursor, path::Path, sync::Arc};
use symphonia::core::{
    audio::{AudioBufferRef, Signal},
    codecs::Decoder,
    errors::Error,
    formats::{FormatOptions, FormatReader},
    io::MediaSourceStream,
    probe::Hint,
};
use web_audio_api::{
    context::{AudioContext, BaseAudioContext},
    node::{AudioNode, AudioScheduledSourceNode, GainNode},
    AudioBuffer,
};

struct Reader {
    format: Box<dyn FormatReader>,
    decoder: Box<dyn Decoder>,
    rate: usize,
    channels: usize,
}
impl Reader {
    fn open(bytes: Arc<[u8]>) -> Result<Self, String> {
        let source = MediaSourceStream::new(Box::new(Cursor::new(bytes)), Default::default());
        let opts = FormatOptions {
            enable_gapless: true,
            ..Default::default()
        };
        let format = symphonia::default::get_probe()
            .format(
                Hint::new().with_extension("mp3"),
                source,
                &opts,
                &Default::default(),
            )
            .map_err(|e| e.to_string())?
            .format;
        let params = &format.default_track().ok_or("No MP3 track")?.codec_params;
        let rate = params.sample_rate.ok_or("No rate")? as usize;
        let channels = params.channels.ok_or("No channels")?.count();
        if !(1..=2).contains(&channels) || !matches!(rate, 44100 | 48000) {
            return Err("Unsupported stream format".into());
        }
        let decoder = symphonia::default::get_codecs()
            .make(params, &Default::default())
            .map_err(|e| e.to_string())?;
        Ok(Self {
            format,
            decoder,
            rate,
            channels,
        })
    }

    fn packet(&mut self, out: &mut [VecDeque<f32>]) -> Result<bool, String> {
        let packet = match self.format.next_packet() {
            Ok(p) => p,
            Err(Error::IoError(e)) if e.kind() == std::io::ErrorKind::UnexpectedEof => {
                return Ok(false)
            }
            Err(e) => return Err(e.to_string()),
        };
        let AudioBufferRef::F32(samples) =
            self.decoder.decode(&packet).map_err(|e| e.to_string())?
        else {
            return Err("Expected float MP3 decoder".into());
        };
        if samples.spec().channels.count() != out.len() || samples.spec().rate as usize != self.rate
        {
            return Err("Stream format changed".into());
        }
        for (i, dest) in out.iter_mut().enumerate() {
            dest.extend(samples.chan(i))
        }
        Ok(true)
    }
}

pub struct Stream {
    bytes: Arc<[u8]>,
    reader: Reader,
    rate: usize,
    converter: Option<FftFixedInOut<f32>>,
    input: Vec<VecDeque<f32>>,
    output: Vec<VecDeque<f32>>,
    next: f64,
}
impl Stream {
    pub fn new(folder: &Path, name: &str, rate: u32, offset: f64) -> Result<Self, String> {
        let stem = name.strip_suffix(".mp3").ok_or("Invalid extension")?;
        if stem.is_empty()
            || !stem
                .bytes()
                .all(|c| c.is_ascii_alphanumeric() || b"-_".contains(&c))
        {
            return Err("Invalid recording name".into());
        }
        let file = folder.join(name);
        let meta = file.symlink_metadata().map_err(|e| e.to_string())?;
        if !meta.is_file() || meta.len() > 2 * 1024 * 1024 {
            return Err("Not a bundled loop".into());
        }
        // Keep compressed bytes for seamless rewind, never a whole decoded track.
        let bytes: Arc<[u8]> = std::fs::read(file).map_err(|e| e.to_string())?.into();
        let reader = Reader::open(bytes.clone())?;
        let rate = rate as usize;
        let channels = reader.channels;
        let converter = if rate == reader.rate {
            None
        } else {
            Some(FftFixedInOut::new(reader.rate, rate, 1024, channels).map_err(|e| e.to_string())?)
        };
        let delay = converter.as_ref().map_or(0, |c| c.output_delay());
        let mut s = Self {
            reader,
            bytes,
            rate,
            converter,
            next: 0.,
            input: vec![VecDeque::new(); channels],
            output: vec![VecDeque::new(); channels],
        };
        s.skip(delay + (offset * rate as f64).round() as usize)?;
        Ok(s)
    }
    fn fill(&mut self, needed: usize) -> Result<(), String> {
        while self.output[0].len() < needed {
            let n = self
                .converter
                .as_ref()
                .map_or(1152, |c| c.input_frames_next());
            let mut rewound = false;
            while self.input[0].len() < n {
                if !self.reader.packet(&mut self.input)? {
                    if rewound {
                        return Err("Empty loop".into());
                    }
                    self.reader = Reader::open(self.bytes.clone())?;
                    rewound = true;
                }
            }
            if let Some(c) = self.converter.as_mut() {
                let chunk: Vec<Vec<f32>> = self
                    .input
                    .iter_mut()
                    .map(|q| q.drain(..n).collect())
                    .collect();
                let converted = c.process(&chunk, None).map_err(|e| e.to_string())?;
                for (q, data) in self.output.iter_mut().zip(converted) {
                    q.extend(data)
                }
            } else {
                for (q, src) in self.output.iter_mut().zip(&mut self.input) {
                    q.extend(src.drain(..n))
                }
            }
        }
        Ok(())
    }
    fn skip(&mut self, mut n: usize) -> Result<(), String> {
        while n > 0 {
            let len = n.min(4096);
            self.fill(len)?;
            for q in &mut self.output {
                q.drain(..len);
            }
            n -= len;
        }
        Ok(())
    }
    pub fn start(
        &mut self,
        ctx: &AudioContext,
        gain: &GainNode,
        lag: f64,
        at: f64,
    ) -> Result<(), String> {
        self.skip((lag * self.rate as f64).round() as usize)?;
        self.next = at;
        self.pump(ctx, gain)
    }
    pub fn pump(&mut self, ctx: &AudioContext, gain: &GainNode) -> Result<(), String> {
        let now = ctx.current_time();
        if self.next + 0.02 < now {
            return Err("Stream underrun".into());
        }
        let len = self.rate / 4;
        while self.next < now + 0.55 {
            self.fill(len)?;
            let samples = self
                .output
                .iter_mut()
                .map(|q| q.drain(..len).collect())
                .collect();
            let mut node = ctx.create_buffer_source();
            node.set_buffer(AudioBuffer::from(samples, self.rate as f32));
            node.connect(gain);
            node.start_at(self.next);
            self.next += len as f64 / self.rate as f64;
        }
        Ok(())
    }
}

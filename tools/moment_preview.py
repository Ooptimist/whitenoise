"""Record the actual canvas for every pet interaction and build the local preview index."""

from argparse import ArgumentParser
from io import BytesIO
from pathlib import Path
import base64
import html
import os

from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
DEMO = ROOT / "dist" / "whitenoise-demo.html"
OUTPUT = ROOT / "dist" / "interaction-preview"
ORDER = ["farm", "town", "camp", "sea", "cabin", "garden", "study", "pond", "train",
         "space", "airship", "laundry", "bamboo", "relations"]
NEW_SCENES = ["greenhouse", "desert", "hotspring", "nightferry"]
RELATION_SCENES = {
    "keep-seat": "town", "high-and-low": "farm", "wait-for-friend": "pond",
    "energetic-and-calm": "sea", "dry-a-friend": "laundry", "pass-a-keepsake": "garden",
    "share-sun": "cabin", "copy-my-gesture": "camp", "find-lost-object": "study",
    "look-together": "airship", "tidy-up-together": "bamboo", "same-moment": "space",
}

BROWSER_CAPTURE = """({sceneId,id,relation})=>{
  loadScene(sceneId);
  time=18;
  state.roam=false;
  hover=marker=null;
  state.px=state.py=-1;
  const def=(relation?petRelations:sceneMoments[sceneId]).find(item=>item.id===id);
  const preview=def.preview??{};
  state.season=seasonTarget=preview.season??(scene.seasons.defaultPhase??0);
  fx.snowCover=farmSeasonAt(state.season).winter;
  setClock(preview.clock??13);
  if(weather){
    setItemOn(weather,!!preview.rain);
    weather.vis=preview.rain?1:0;
  }
  fx.rainI=fx.wet=preview.rain?1:0;
  if(fx.farm)fx.farm.cloudCover=preview.rain?1:0;
  if(fx.environment?.cloudCover!==undefined)fx.environment.cloudCover=preview.rain?1:0;
  for(const item of preview.on??[])if(itemById[item]){
    setItemOn(itemById[item],true);itemById[item].vis=1;
  }
  const a=pets.find(pet=>def.species?.[0].includes(pet.spr))??pets[0];
  const b=pets.find(pet=>pet!==a&&def.species?.[1].includes(pet.spr))??pets[1];
  for(const pet of pets){
    pet.on=pet===a||pet===b;
    pet.vis=Number(pet.on);
  }
  setActive(pets.indexOf(a));
  update(0);
  const points=relation?relationSpots(a,def):def.spots;
  const actors=[a,b];
  for(const [i,[x,y]] of points.entries()){
    const near=settle(x+(i?9:-9),y+2);
    Object.assign(actors[i],near);
  }
  // Use the normal action entry, real navigation and scene render loop.
  const error=startSceneMoment(def,a);
  if(error)throw new Error(id+': '+error);
  for(let frame=0;frame<720 && fx.moment && !fx.moment.playing;frame++){
    time+=1/30;update(1/30);
  }
  if(!fx.moment?.playing)throw new Error(id+': the pets did not reach the interaction');
  const job=fx.moment, images=[], focus=[];
  const capture=()=>{
    render();
    const phase=clamp(job.age/def.duration,0,1);
    images.push({image:canvas.toDataURL(),phase});
    for(const {pet} of job.actors){
      const pose=petRenderPose(pet);
      focus.push([pose.x-11,pose.y-22],[pose.x+11,pose.y+7]);
    }
    for(const track of def.tracks) {
      const [x,y,,,alpha]=momentTrackAt(track,job,phase);
      if(alpha>.27)focus.push([x-7,y-7],[x+7,y+7]);
    }
  };
  capture();
  for(let frame=0;frame<660 && fx.moment;frame++){
    time+=1/30;update(1/30);
    if(frame % 4===3 && fx.moment)capture();
  }
  if(fx.moment)throw new Error(id+': the interaction did not finish');
  capture();
  if(images.length<7)throw new Error(id+': action ended before it could be recorded');
  const xs=focus.map(point=>point[0]), ys=focus.map(point=>point[1]);
  const frame=preview.focus??[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  return {images, frame, name:def.name, detail:def.detail, scene:scene.name, id};
}"""


def decode(value):
    return Image.open(BytesIO(base64.b64decode(value.split(",", 1)[1]))).convert("RGB")


def focus_view(bounds):
    left, top, right, bottom = bounds
    center_x, center_y = (left + right) / 2, (top + bottom) / 2
    width = min(320, max(112, right - left + 20, (bottom - top + 18) * 16 / 9))
    height = width * 9 / 16
    return max(0, min(320 - width, center_x - width / 2)), max(0, min(180 - height, center_y - height / 2)), width, height


def save_gif(result, output):
    frames = [decode(frame["image"]) for frame in result["images"]]
    if len({frame.tobytes() for frame in frames}) < 5:
        raise RuntimeError(f"{result['id']}: too few distinct frames")
    palette_sample = Image.new("RGB", (frames[0].width, frames[0].height * 4))
    for i, index in enumerate([0, len(frames) // 3, len(frames) * 2 // 3, len(frames) - 1]):
        palette_sample.paste(frames[index], (0, i * frames[0].height))
    palette = palette_sample.quantize(colors=224)
    encoded = [frame.quantize(palette=palette, dither=Image.Dither.NONE) for frame in frames]
    durations = [300] + [133] * (len(encoded) - 2) + [700]
    encoded[0].save(output, save_all=True, append_images=encoded[1:], duration=durations,
                    loop=0, optimize=True, disposal=1)
    # An in-progress frame is kept as a static fallback and for the contact sheets.
    middle = min(range(len(frames)), key=lambda i: abs(result["images"][i]["phase"] - .67))
    x, y, w, h = focus_view(result["frame"])
    crop = tuple(round(v) for v in (x, y, x + w, y + h))
    return frames[middle].crop(crop).resize((320, 180), Image.Resampling.NEAREST)


def save_contact_sheet(entries, path):
    width, height, caption = 320, 180, 27
    font_path = Path(os.environ.get("WINDIR", r"C:Windows")) / "Fonts" / "msyh.ttc"
    font = ImageFont.truetype(str(font_path), 15) if font_path.exists() else ImageFont.load_default()
    sheet = Image.new("RGB", (width * 2, (height + caption) * ((len(entries) + 1) // 2)), "#142029")
    draw = ImageDraw.Draw(sheet)
    for i, entry in enumerate(entries):
        x, y = i % 2 * width, i // 2 * (height + caption)
        sheet.paste(entry["poster"], (x, y))
        draw.text((x + 10, y + height + 4), entry["name"], font=font, fill="#edf4f0")
    sheet.save(path, optimize=True)


def create_index(groups, output, title):
    escape = html.escape
    chips = "".join(f'<a href="#{key}">{escape(name)}</a>' for key, name, _ in groups)
    sections = []
    for key, name, entries in groups:
        cards = []
        for entry in entries:
            gif = escape(f"{key}/{entry['id']}.gif", quote=True)
            title = escape(entry["name"])
            location = f'<span class="location">{escape(entry["scene"])}</span>' if key == "relations" else ""
            x, y, w, h = focus_view(entry["frame"])
            focus = f"width:{320/w*100:.2f}%; left:{-x/w*100:.2f}%; top:{-y/h*100:.2f}%"
            cards.append(f"""
              <article>
                <a class="preview" href="{gif}" aria-label="{title}，打开单独的动图">
                  <img loading="lazy" width="320" height="180" src="{gif}" style="{focus}" alt="{title}的实际场景动图">
                </a>
                <div class="caption"><h3>{title}{location}</h3><p>{escape(entry['detail'])}</p></div>
              </article>""")
        sections.append(f"""
          <section id="{key}">
            <header class="section-heading"><h2>{escape(name)}</h2><a href="{key}.png">静态截图</a></header>
            <div class="grid">{''.join(cards)}</div>
          </section>""")
    total = sum(len(entries) for _, _, entries in groups)
    (output / "index.html").write_text(f"""<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>像素白噪音 · {escape(title)}</title>
<style>
  :root {{ color-scheme:dark; font-family:system-ui,"Microsoft YaHei",sans-serif; color:#edf4f0; background:#111c24; }}
  * {{ box-sizing:border-box; }}
  body {{ margin:0; }}
  main {{ width:min(1120px, calc(100% - 36px)); margin:0 auto; padding:40px 0 65px; }}
  h1 {{ margin:0 0 12px; font-size:clamp(27px,4vw,43px); letter-spacing:-.03em; }}
  h2 {{ margin:0; font-size:23px; }} h3 {{ margin:0 0 6px; font-size:16px; }}
  p {{ margin:0; color:#bfd0ce; line-height:1.65; }}
  a {{ color:#c3e7da; text-underline-offset:.22em; }}
  nav {{ display:flex; flex-wrap:wrap; gap:7px; margin:20px 0 30px; }}
  nav a {{ border:1px solid #3a5055; border-radius:7px; padding:5px 10px; text-decoration:none; font-size:13px; }}
  section {{ margin:32px 0; scroll-margin-top:18px; }}
  .section-heading {{ display:flex; align-items:baseline; justify-content:space-between; margin-bottom:12px; }}
  .section-heading a,.location {{ color:#a5bbb9; font-size:13px; }}
  .location {{ margin-left:9px; font-weight:400; }}
  .grid {{ display:grid; grid-template-columns:repeat(auto-fit,minmax(min(230px,100%),1fr)); gap:12px; }}
  article {{ border:1px solid #30444d; background:#1a2932; border-radius:9px; overflow:hidden; }}
  .preview {{ display:block; position:relative; overflow:hidden; aspect-ratio:16/9; background:#101b22; }}
  img {{ display:block; position:absolute; width:100%; max-width:none; height:auto; image-rendering:pixelated; }}
  .caption {{ padding:11px 12px; }}
  .caption p {{ font-size:13px; }}
  :focus-visible {{ outline:2px solid #d5efb9; outline-offset:3px; }}
  @media (min-width:880px) {{ .grid {{ grid-template-columns:repeat(4,minmax(0,1fr)); }} }}
</style>
</head>
<body><main>
<header><h1>{escape(title)}</h1>
<p>{total} 段实际运行画面。卡片放大了动作区域，点动图可看完整场景，点场景旁的链接可查看静态截图。 <a href="../whitenoise-demo.html">打开演示</a></p></header>
<nav aria-label="跳到场景">{chips}</nav>
{''.join(sections)}
</main></body></html>""", encoding="utf-8")


def main():
    parser = ArgumentParser(description=__doc__)
    parser.add_argument("--chrome", type=Path, default=None)
    parser.add_argument("--output", type=Path, default=OUTPUT)
    parser.add_argument("--new-scenes", action="store_true", help="Record the four new scenes")
    args = parser.parse_args()
    chrome = args.chrome or Path(os.environ.get("ProgramFiles", r"C:Program Files")) / (
        "Google/Chrome/Application/chrome.exe"
    )
    args.output.mkdir(parents=True, exist_ok=True)
    groups = []
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(executable_path=str(chrome) if chrome.exists() else None)
        page = browser.new_page(viewport={"width": 1360, "height": 960})
        errors = []
        page.on("pageerror", lambda error: errors.append(str(error)))
        page.add_init_script("window.requestAnimationFrame=()=>0;")
        page.goto(DEMO.as_uri())
        lists = page.evaluate("""()=>{
          const result=Object.fromEntries(SCENES.map(s=>[s.id,[s.name,sceneMoments[s.id].map(d=>d.id)]]));
          result.relations=['宠物之间的关系',petRelations.map(d=>d.id)];
          return result;
        }""")
        for key in NEW_SCENES if args.new_scenes else ORDER:
            name, ids = lists[key]
            directory = args.output / key
            directory.mkdir(exist_ok=True)
            entries = []
            for item_id in ids:
                relation = key == "relations"
                result = page.evaluate(BROWSER_CAPTURE, {
                    "sceneId": RELATION_SCENES[item_id] if relation else key,
                    "id": item_id,
                    "relation": relation,
                })
                result["poster"] = save_gif(result, directory / f"{item_id}.gif")
                del result["images"]
                entries.append(result)
                print(f"{key}/{item_id}.gif", flush=True)
            save_contact_sheet(entries, args.output / f"{key}.png")
            groups.append((key, name, entries))
        if errors:
            raise RuntimeError(errors)
    title = "四张新场景 · 互动预览" if args.new_scenes else "宠物互动预览"
    create_index(groups, args.output, title)
    print(f"Created {sum(len(entries) for _, _, entries in groups)} action previews at {args.output}")


if __name__ == "__main__":
    main()

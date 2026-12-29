/** Typeset the Open Graph cards with the same portrait, type and orbits as the homepage.
 * Optional design tool only. No canvas library is shipped to the browser or Worker. */
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { sky, foreground } from "./cover-curves.mjs";

const root = fileURLToPath(new URL("../", import.meta.url));
const media = join(root, "public", "media");
if (process.argv[2] !== "--fonts") {
  execFileSync(
    process.env.PYTHON || "python3",
    ["-B", "scripts/localized-social-covers.py", ...process.argv.slice(2)],
    { cwd: root, stdio: "inherit" },
  );
} else {
  const { createCanvas, GlobalFonts, loadImage, Path2D } = createRequire(
    import.meta.url,
  )("@napi-rs/canvas");
  for (const name of ["Name", "Caption", "Surname"]) {
    if (
      !GlobalFonts.registerFromPath(join(process.argv[3], name + ".ttf"), name)
    )
      throw Error("Missing " + name);
  }
  const layer = (svg) =>
    loadImage(
      Buffer.from(svg.replace("<svg ", '<svg width="1472" height="1139" ')),
    );
  const [back, photo, front] = await Promise.all([
    layer(sky.replace('<g stroke="url(#light)">', '<g stroke="#ad9df6">')),
    loadImage(join(media, "portrait-print-820.webp")),
    layer(foreground),
  ]);
  const captions = {
    en: ["Software engineering student", "Search & distributed systems"],
    de: ["Student der Softwaretechnik", "Suchmaschinen & verteilte Systeme"],
  };
  for (const language of process.argv.slice(4)) {
    const [role, field] = captions[language];
    const c = createCanvas(1200, 630);
    const ctx = c.getContext("2d");
    const lavender = "#c3b4ff",
      white = "#faf9ff",
      ink = "#0c0c14";
    const x = 901,
      y = 312,
      r = 205;
    const glow = ctx.createRadialGradient(x, y, 80, x, y, 500);
    glow.addColorStop(0, "#413177");
    glow.addColorStop(0.58, "#1e1939");
    glow.addColorStop(1, ink);
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, c.width, c.height);
    function orbit(image) {
      ctx.drawImage(image, x - 394, y - 305, 788, 610);
    }
    orbit(back);
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.drawImage(photo, x - r, y - r - r * 0.035, 2 * r, 2.5 * r);
    ctx.restore();
    ctx.strokeStyle = "#b4a7e894";
    ctx.lineWidth = 1.25;
    ctx.stroke();
    orbit(front);
    ctx.save();
    ctx.translate(64, 58);
    ctx.fillStyle = lavender;
    ctx.beginPath();
    ctx.roundRect(0, 0, 49, 49, 11);
    ctx.fill();
    ctx.translate(6, 10);
    ctx.scale(0.91, 0.91);
    ctx.fillStyle = ink;
    ctx.fill(
      new Path2D(
        "M1 29V3h5.3l13.3 17.4V3H41v5.3h-7.9V29h-5.8V8.3h-2.4V29h-5.2L6.6 11.6V29Z",
      ),
    );
    ctx.restore();
    function line(text, x, y, font, size, color, spacing = 0) {
      ctx.font = size + "px " + font;
      ctx.fillStyle = color;
      ctx.letterSpacing = spacing + "px";
      ctx.fillText(text, x, y);
      if (ctx.measureText(text).width + x > 609)
        throw Error("Line too long: " + text);
    }
    line(role, 131, 91, "Caption", 25, white, -0.5);
    line("Nikola", 54, 279, "Name", 158, white, -9);
    line("Topalov", 62, 430, "Surname", 180, lavender, -5);
    line(field, 65, 557, "Caption", language === "en" ? 33 : 29, white, -0.8);
    await writeFile(
      join(
        media,
        language === "en" ? "social-cover.jpg" : "social-cover-de.jpg",
      ),
      c.toBuffer("image/jpeg", 78),
    );
  }
}

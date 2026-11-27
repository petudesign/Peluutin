import * as THREE from "three";

export function textureFor(text: string, fontSize = 28, theme: "light" | "dark" = "dark") {
  const canvas = document.createElement("canvas");
  canvas.width = 320;
  canvas.height = 88;
  const context = canvas.getContext("2d")!;
  context.font = `700 ${fontSize}px Manrope, sans-serif`;
  context.textAlign = "center";
  const width = Math.min(300, context.measureText(text).width + 32),
    left = (320 - width) / 2;
  context.fillStyle = theme === "dark" ? "rgba(23,50,77,.97)" : "rgba(248,251,251,.97)";
  context.roundRect(left, 5, width, 52, 11);
  context.fill();
  if (theme === "light") {
    context.strokeStyle = "rgba(27,60,72,.22)";
    context.lineWidth = 2;
    context.stroke();
  }
  context.fillStyle = theme === "dark" ? "#fff" : "#17303a";
  context.fillText(text, 160, 42);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

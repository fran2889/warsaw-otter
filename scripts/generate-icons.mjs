import { mkdir, writeFile } from 'node:fs/promises';

import sharp from 'sharp';

const OUT = new URL('../public/', import.meta.url);
const ICONS = new URL('../public/icons/', import.meta.url);

const otterArtwork = `
  <g>
    <!-- ears -->
    <circle cx="150" cy="178" r="48" fill="#E7D2B2" />
    <circle cx="362" cy="178" r="48" fill="#E7D2B2" />
    <circle cx="150" cy="178" r="25" fill="#8E3521" />
    <circle cx="362" cy="178" r="25" fill="#8E3521" />
    <!-- head -->
    <ellipse cx="256" cy="264" rx="150" ry="138" fill="#F4E6CF" />
    <!-- tuft -->
    <path d="M228 138 Q240 112 256 132 Q272 110 286 138" fill="#F4E6CF" />
    <!-- cheeks -->
    <circle cx="158" cy="308" r="20" fill="#E7A98A" opacity="0.55" />
    <circle cx="354" cy="308" r="20" fill="#E7A98A" opacity="0.55" />
    <!-- muzzle -->
    <ellipse cx="256" cy="326" rx="106" ry="72" fill="#FCF5E8" />
    <!-- eyes -->
    <circle cx="203" cy="250" r="15" fill="#1B2D35" />
    <circle cx="309" cy="250" r="15" fill="#1B2D35" />
    <circle cx="208" cy="245" r="4.5" fill="#FFF9EE" />
    <circle cx="314" cy="245" r="4.5" fill="#FFF9EE" />
    <!-- nose -->
    <path d="M224 294 Q256 276 288 294 Q292 300 286 310 Q270 328 256 328 Q242 328 226 310 Q220 300 224 294Z" fill="#1B2D35" />
    <ellipse cx="246" cy="296" rx="8" ry="4" fill="#45606B" opacity="0.8" />
    <!-- mouth -->
    <path d="M256 326 L256 342 M256 342 Q240 358 218 348 M256 342 Q272 358 294 348" fill="none" stroke="#1B2D35" stroke-width="8" stroke-linecap="round" />
    <!-- whiskers -->
    <path d="M182 316 L116 302 M180 334 L112 338 M330 316 L396 302 M332 334 L400 338" fill="none" stroke="#1B2D35" stroke-width="6" stroke-linecap="round" opacity="0.78" />
    <!-- river wave -->
    <path d="M160 458 C190 436 220 480 256 458 C292 436 322 480 352 458" fill="none" stroke="#F2C66D" stroke-width="13" stroke-linecap="round" />
  </g>
`;

function iconSvg({ rounded = true, scale = 1 } = {}) {
    const bg = rounded
        ? '<rect width="512" height="512" rx="112" fill="#A33F28" />'
        : '<rect width="512" height="512" fill="#A33F28" />';
    const offset = (512 * (1 - scale)) / 2;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512">
  ${bg}
  ${rounded ? '<circle cx="438" cy="86" r="96" fill="#B85336" opacity="0.7" /><circle cx="64" cy="458" r="118" fill="#8E3521" opacity="0.75" />' : ''}
  <g transform="translate(${offset} ${offset}) scale(${scale})">
    ${otterArtwork}
  </g>
</svg>`;
}

await mkdir(ICONS, { recursive: true });

const outputs = [
    { file: new URL('favicon.svg', OUT), svg: iconSvg({ rounded: true }), png: false },
    { file: new URL('icons/icon-192.png', OUT), svg: iconSvg({ rounded: true }), png: true, size: 192 },
    { file: new URL('icons/icon-512.png', OUT), svg: iconSvg({ rounded: true }), png: true, size: 512 },
    {
        file: new URL('icons/icon-maskable-512.png', OUT),
        svg: iconSvg({ rounded: false, scale: 0.82 }),
        png: true,
        size: 512,
    },
    {
        file: new URL('apple-touch-icon.png', OUT),
        svg: iconSvg({ rounded: false, scale: 0.9 }),
        png: true,
        size: 180,
    },
];

for (const { file, svg, png, size } of outputs) {
    if (!png) {
        await writeFile(file, svg, 'utf8');
        continue;
    }
    await sharp(Buffer.from(svg)).resize(size, size).png().toFile(file.pathname);
}

console.log('Generated favicon, PWA icons and apple-touch-icon.');

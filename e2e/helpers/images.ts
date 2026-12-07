import sharp from 'sharp';

/**
 * Image PNG réelle générée à la volée. Un PNG minimal d'un pixel est refusé par
 * `sharp` côté API ; cette image de portrait de test traverse donc réellement
 * le pipeline de redimensionnement et de conversion WebP.
 */
export async function createTestImage(width = 480, height = 640): Promise<Buffer> {
  return sharp({
    create: {
      width,
      height,
      channels: 3,
      background: { r: 210, g: 180, b: 160 },
    },
  })
    .png()
    .toBuffer();
}

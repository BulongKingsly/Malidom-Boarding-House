export async function compressImageFile(
  file: File,
  maxBytes: number,
  failureMessage: string
): Promise<File> {
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('This browser could not prepare the selected photo for upload.');
    }

    for (const maxDimension of [1600, 1300, 1000]) {
      const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      for (const quality of [0.82, 0.72, 0.62, 0.52]) {
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, 'image/jpeg', quality)
        );
        if (blob && blob.size < maxBytes) {
          const baseName = file.name.replace(/\.[^.]+$/, '') || 'photo';
          return new File([blob], `${baseName}.jpg`, {
            type: 'image/jpeg',
            lastModified: Date.now()
          });
        }
      }
    }

    throw new Error(failureMessage);
  } finally {
    bitmap.close();
  }
}

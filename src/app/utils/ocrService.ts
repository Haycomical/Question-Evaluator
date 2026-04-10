/**
 * OCR service using Tesseract.js for handwriting / printed text recognition.
 * Supports images (JPG, PNG, BMP, GIF, TIFF) and plain TXT files.
 */

export type OcrProgressCallback = (progress: number, status: string) => void;

const IMAGE_EXTS = new Set([
  'jpg', 'jpeg', 'png', 'bmp', 'gif', 'webp', 'tiff', 'tif',
]);

/** Extract text from an image data-URL using Tesseract.js */
export async function extractTextFromImage(
  imageDataUrl: string,
  onProgress?: OcrProgressCallback
): Promise<string> {
  try {
    const { createWorker } = await import('tesseract.js');
    onProgress?.(0, 'Loading OCR engine…');

    const worker = await createWorker('eng', 1, {
      logger: (m: { status: string; progress: number }) => {
        if (onProgress) {
          const pct = Math.round(m.progress * 100);
          onProgress(pct, m.status.replace(/_/g, ' '));
        }
      },
    });

    onProgress?.(10, 'Recognizing text…');
    const { data } = await worker.recognize(imageDataUrl);
    await worker.terminate();

    onProgress?.(100, 'Done');
    return data.text.trim();
  } catch (err) {
    console.error('Tesseract OCR error:', err);
    throw new Error('OCR failed. Please try again.');
  }
}

export interface OcrResult {
  text: string;
  isImage: boolean;
  supported: boolean;
  errorMessage?: string;
}

/**
 * Process an uploaded file and return extracted text.
 * For images → Tesseract OCR
 * For .txt  → direct read
 * For other → unsupported notice
 */
export async function processUploadedFile(
  file: File,
  fileDataUrl: string,
  onProgress?: OcrProgressCallback
): Promise<OcrResult> {
  const ext = (file.name.split('.').pop() ?? '').toLowerCase();
  const isImage = IMAGE_EXTS.has(ext);

  if (ext === 'txt') {
    try {
      const text = await file.text();
      return { text: text.trim(), isImage: false, supported: true };
    } catch {
      return {
        text: '',
        isImage: false,
        supported: true,
        errorMessage: 'Could not read text file.',
      };
    }
  }

  if (isImage) {
    try {
      const text = await extractTextFromImage(fileDataUrl, onProgress);
      return { text, isImage: true, supported: true };
    } catch (err: unknown) {
      return {
        text: '',
        isImage: true,
        supported: true,
        errorMessage: err instanceof Error ? err.message : 'OCR failed.',
      };
    }
  }

  // PDF / DOC / DOCX – browser-side extraction not supported without a backend
  return {
    text: '',
    isImage: false,
    supported: false,
    errorMessage: `${ext.toUpperCase()} files cannot be automatically processed. Please upload your answer as an image (JPG/PNG) or text file (TXT) for automatic evaluation.`,
  };
}

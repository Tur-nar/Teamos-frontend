const MAX_LOGO_SIZE_BYTES = 5 * 1024 * 1024;
const ORGANIZATION_LOGO_SIZE = 400;
const ALLOWED_LOGO_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

export type OrganizationLogoMode = "crop" | "fit";

export type OrganizationLogoCropPosition = {
  x: number;
  y: number;
};

function clampUnit(value: number): number {
  return Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0.5;
}

export function getOrganizationLogoValidationError(file: File): string | null {
  if (!ALLOWED_LOGO_TYPES.has(file.type)) {
    return "Choose a JPEG, PNG, GIF, or WEBP image.";
  }

  if (file.size === 0 || file.size > MAX_LOGO_SIZE_BYTES) {
    return "Choose an image no larger than 5 MB.";
  }

  return null;
}

export async function prepareOrganizationLogo(
  file: File,
  mode: OrganizationLogoMode,
  cropPosition: OrganizationLogoCropPosition,
): Promise<File> {
  const validationError = getOrganizationLogoValidationError(file);
  if (validationError) {
    throw new Error(validationError);
  }

  if (typeof document === "undefined") {
    throw new Error("Logo images can only be prepared in a browser.");
  }

  const imageUrl = URL.createObjectURL(file);

  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const loadedImage = new Image();
      loadedImage.onload = () => resolve(loadedImage);
      loadedImage.onerror = () =>
        reject(new Error("The selected logo could not be opened."));
      loadedImage.src = imageUrl;
    });

    if (!image.naturalWidth || !image.naturalHeight) {
      throw new Error("The selected logo has invalid image dimensions.");
    }

    const canvas = document.createElement("canvas");
    canvas.width = ORGANIZATION_LOGO_SIZE;
    canvas.height = ORGANIZATION_LOGO_SIZE;
    const context = canvas.getContext("2d");
    if (!context) {
      throw new Error("The selected logo could not be prepared for upload.");
    }

    if (mode === "fit") {
      const scale = Math.min(
        ORGANIZATION_LOGO_SIZE / image.naturalWidth,
        ORGANIZATION_LOGO_SIZE / image.naturalHeight,
      );
      const width = image.naturalWidth * scale;
      const height = image.naturalHeight * scale;
      context.drawImage(
        image,
        (ORGANIZATION_LOGO_SIZE - width) / 2,
        (ORGANIZATION_LOGO_SIZE - height) / 2,
        width,
        height,
      );
    } else {
      const cropSize = Math.min(image.naturalWidth, image.naturalHeight);
      const cropX =
        (image.naturalWidth - cropSize) * clampUnit(cropPosition.x);
      const cropY =
        (image.naturalHeight - cropSize) * clampUnit(cropPosition.y);
      context.drawImage(
        image,
        cropX,
        cropY,
        cropSize,
        cropSize,
        0,
        0,
        ORGANIZATION_LOGO_SIZE,
        ORGANIZATION_LOGO_SIZE,
      );
    }

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((result) => {
        if (result) {
          resolve(result);
        } else {
          reject(
            new Error("The selected logo could not be prepared for upload."),
          );
        }
      }, "image/png");
    });

    const originalName = file.name.replace(/\.[^.]+$/, "").trim();
    const preparedFile = new File(
      [blob],
      `${originalName || "organisation-logo"}.png`,
      {
        type: "image/png",
        lastModified: Date.now(),
      },
    );

    const preparedFileError = getOrganizationLogoValidationError(preparedFile);
    if (preparedFileError) {
      throw new Error(preparedFileError);
    }

    return preparedFile;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

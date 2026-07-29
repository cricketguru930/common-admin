// Convert blob URL to data URL to avoid CORS/tainted canvas issues
const blobToDataURL = (blob) => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
};

// Convert any URL (blob, http, etc.) to data URL
const urlToDataURL = async (url) => {
  // If it's already a data URL, return it
  if (url.startsWith("data:")) {
    return url;
  }

  // If it's a blob URL, convert it to data URL
  if (url.startsWith("blob:")) {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      return await blobToDataURL(blob);
    } catch (error) {
      console.error("Error converting blob to data URL:", error);
      throw error;
    }
  }

  // For HTTP/HTTPS URLs, try to fetch and convert
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return await blobToDataURL(blob);
  } catch (error) {
    // If fetch fails due to CORS, we'll handle it in createImage
    console.warn("Fetch failed, will try direct image load:", error);
    return url; // Return original URL to try direct loading
  }
};

// For react-image-crop, we work with the image element directly
export default async function getCroppedImg(imageElement, crop) {
  if (!imageElement || !crop) {
    throw new Error("Image element and crop are required");
  }

  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("No 2d context");
  }

  const scaleX = imageElement.naturalWidth / imageElement.width;
  const scaleY = imageElement.naturalHeight / imageElement.height;

  // Calculate crop dimensions in pixels
  const cropX = (crop.x / 100) * imageElement.naturalWidth;
  const cropY = (crop.y / 100) * imageElement.naturalHeight;
  const cropWidth = (crop.width / 100) * imageElement.naturalWidth;
  const cropHeight = (crop.height / 100) * imageElement.naturalHeight;

  // Set canvas size to match the cropped area
  canvas.width = cropWidth;
  canvas.height = cropHeight;

  // Draw the cropped image
  ctx.drawImage(
    imageElement,
    cropX,
    cropY,
    cropWidth,
    cropHeight,
    0,
    0,
    cropWidth,
    cropHeight
  );

  // Convert canvas to blob with high quality JPEG to maintain quality while reducing file size
  return new Promise((resolve, reject) => {
    try {
      // Use JPEG with 0.95 quality (95%) for better file size while maintaining high quality
      // This is better than PNG for photos and maintains excellent visual quality
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Canvas is empty"));
            return;
          }
          // Create a File object from the blob with JPEG format
          // JPEG at 95% quality maintains excellent visual quality with smaller file size
          const file = new File([blob], "cropped-image.jpg", { type: "image/jpeg" });
          resolve(file);
        },
        "image/jpeg",
        0.95 // 95% quality - excellent quality with good file size
      );
    } catch (error) {
      reject(new Error(`Failed to export canvas: ${error.message}`));
    }
  });
}

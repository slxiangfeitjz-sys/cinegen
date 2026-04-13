// Service for generating images via Pollinations.ai (Free, No API Key required)
// This avoids Google API quota limits for image generation steps.

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export const generateImage = async (
  prompt: string, 
  aspectRatio: "16:9" | "1:1" = "16:9",
  referenceImages: { data: string; mimeType: string }[] = []
): Promise<string> => {
  const width = aspectRatio === "16:9" ? 1280 : 1024;
  const height = aspectRatio === "16:9" ? 720 : 1024;
  
  const fetchImage = async (p: string, seed: number): Promise<Blob> => {
    // 530 errors are often caused by long URLs or origin reaching timeouts.
    // Clean prompt to letters and numbers only and keep it very short for the URL path.
    const cleanPrompt = p.replace(/[^a-zA-Z0-9\s]/g, '').replace(/\s+/g, ' ').trim().substring(0, 60);
    const encoded = encodeURIComponent(cleanPrompt || "cinematic scene");
    
    const url = `https://image.pollinations.ai/prompt/${encoded}?width=${width}&height=${height}&seed=${seed}&nologo=true&model=turbo`;
    
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Pollinations API Error: ${response.status}`);
    }
    
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.startsWith('image/')) {
        throw new Error(`Invalid content type: ${contentType}`);
    }
    
    return await response.blob();
  };

  const maxAttempts = 3;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      const seed = Math.floor(Math.random() * 1000000);
      const blob = await fetchImage(prompt, seed);

      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => {
          if (typeof reader.result === 'string') resolve(reader.result);
          else reject(new Error("Failed to convert image to base64"));
        };
        reader.onerror = reject;
        reader.readAsDataURL(blob);
      });
    } catch (error: any) {
      console.warn(`Pollinations attempt ${attempt} failed:`, error.message);
      if (attempt === maxAttempts) {
        console.error("Pollinations image generation failed after all retries.");
        // Return a grey placeholder image
        return "data:image/svg+xml;charset=UTF-8,%3Csvg%20width%3D%221280%22%20height%3D%22720%22%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20viewBox%3D%220%200%201280%20720%22%20preserveAspectRatio%3D%22none%22%3E%3Crect%20width%3D%221280%22%20height%3D%22720%22%20fill%3D%22%232a2a2a%22%3E%3C%2Frect%3E%3Ctext%20x%3D%2250%25%22%20y%3D%2250%25%22%20dy%3D%22.3em%22%20text-anchor%3D%22middle%22%20fill%3D%22%23555555%22%20font-family%3D%22sans-serif%22%20font-size%3D%2232%22%3EIMAGE%20GEN%20TIMEOUT%3C%2Ftext%3E%3C%2Fsvg%3E";
      }
      await sleep(1500 * attempt);
    }
  }
  return "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
};
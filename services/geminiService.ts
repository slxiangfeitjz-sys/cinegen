import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

// Helper to validate API key
export const checkApiKey = () => {
  if (!process.env.API_KEY) {
    console.error("API Key is missing!");
    return false;
  }
  return true;
};

// 1. Text Generation (Synopsis, Script, Sound Text)
export const generateText = async (prompt: string, model: string = 'gemini-3-flash-preview'): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model,
      contents: prompt,
    });
    return response.text || "No text generated.";
  } catch (error) {
    console.error("Text generation error:", error);
    throw error;
  }
};

// 2. Image Generation (Sketches, Storyboards, Lighting)
export const generateImage = async (
  prompt: string, 
  aspectRatio: "16:9" | "1:1" = "16:9",
  referenceImages: { data: string; mimeType: string }[] = []
): Promise<string> => {
  try {
    const parts: any[] = referenceImages.map(img => ({
      inlineData: {
        data: img.data,
        mimeType: img.mimeType,
      }
    }));

    // Append the text prompt
    parts.push({ text: prompt + (referenceImages.length > 0 ? " Please strictly follow the visual style, character appearance, and environment details shown in the provided reference images." : "") });

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: {
        parts: parts,
      },
      config: {
        imageConfig: {
          aspectRatio: aspectRatio,
        },
      },
    });

    let imageUrl = '';
    const candidates = response.candidates;
    if (candidates && candidates.length > 0) {
      const contentParts = candidates[0].content?.parts;
      if (contentParts) {
        for (const part of contentParts) {
          if (part.inlineData) {
            const base64EncodeString = part.inlineData.data;
            imageUrl = `data:image/png;base64,${base64EncodeString}`;
            break;
          }
        }
      }
    }
    
    if (!imageUrl) throw new Error("No image data found in response. This might be due to safety filters.");
    return imageUrl;

  } catch (error: any) {
    console.error("Image generation error:", error);
    throw error;
  }
};

// 3. TTS Generation (Voiceover preview)
export const generateSpeech = async (text: string, voiceName: string = 'Kore'): Promise<string> => {
  try {
    // The gemini-2.5-flash-preview-tts model ONLY supports AUDIO modality.
    // Passing 'AUDIO' as a string literal array ensures no implicit TEXT request is sent.
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text }] }],
      config: {
        responseModalities: ['AUDIO'] as any,
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) throw new Error("No audio data generated");
    
    return base64Audio;
  } catch (error) {
    console.error("Speech generation error:", error);
    throw error;
  }
};
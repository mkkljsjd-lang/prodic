import { GoogleGenAI, Modality } from "@google/genai";

/**
 * Analyzes text using the Gemini API.
 * Uses the environment-provided API key directly.
 */
export const analyzeText = async (text: string): Promise<string> => {
  // Fresh instantiation ensures current key is used
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  const modelName = 'gemini-3-flash-preview';
  
  const prompt = `
    You are a highly versatile Multilingual Language and Grammar Assistant. 
    Task: Process the user input: "${text}" and provide a comprehensive linguistic analysis and translation into Urdu, Arabic, and Burmese.

    STRUCTURE THE OUTPUT EXACTLY AS FOLLOWS USING MARKDOWN:

    ### **A. SENTENCE ANALYSIS & TRANSLATION**
    (Provide this section for any input, treating single words as a one-word sentence if necessary)

    1. **Multilingual Translation:**
       * **Urdu Translation:** [Urdu text]
       * **Arabic Translation:** [Arabic text]
       * **Burmese Translation:** [Burmese text]

    2. **Grammar & Structure Check:**
       * **Grammar Status:** [e.g., "Correct", "Needs Correction"]
       * **Corrected Sentence:** [If applicable]
       * **Grammar Rules/Explanation:** [Short explanation]

    3. **Part of Speech (POS) Tagging:**
       * Provide a table with columns: Word, POS Tag.

    ### **B. DICTIONARY & VERB CONJUGATION**
    (Provide this section primarily if the input is a single word or a short phrase where a core noun/verb can be identified)

    1. **Word Type:** [e.g., Noun, Transitive Verb]
    2. **Multilingual Meanings:**
       * **Urdu Meaning:** [Translation]
       * **Arabic Meaning:** [Translation]
       * **Burmese Meaning:** [Translation]

    3. **Verb Forms (If a verb):**
       * **V1:** [Base]
       * **V2:** [Past]
       * **V3:** [Past Participle]

    4. **Example Sentences:**
       * Sentence 1 (English)
         - Urdu: [Translation]
         - Arabic: [Translation]
         - Burmese: [Translation]

    Please ensure high accuracy in Urdu, Arabic, and Burmese. Use standard fonts and clear Markdown.
  `;

  try {
    const response = await ai.models.generateContent({
      model: modelName,
      contents: prompt,
    });

    return response.text || "No analysis could be generated.";
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    throw new Error(error.message || "An error occurred while analyzing the text.");
  }
};

/**
 * Synthesizes speech for a given text using the Gemini TTS model.
 */
export const synthesizeSpeech = async (text: string): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  try {
    const response = await ai.models.generateContent({
      model: "gemini-2.5-flash-preview-tts",
      contents: [{ parts: [{ text: `Say clearly: ${text}` }] }],
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Puck' },
          },
        },
      },
    });

    return response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data || "";
  } catch (error: any) {
    console.error("Speech Synthesis Error:", error);
    throw error;
  }
};
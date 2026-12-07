import { createVercelGeminiHandler, executeGeminiGenerate } from './_shared.ts';

export default createVercelGeminiHandler(executeGeminiGenerate);

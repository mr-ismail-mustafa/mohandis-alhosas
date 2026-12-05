/*
 * Vercel serverless function: GET /api/models
 * List of Gemini models the frontend switcher offers (first = default). Open endpoint: reveals model ids only.
 */
const { modelsResponse } = require('./_generate-core');

module.exports = async function handler(req, res) {
  res.status(200).json(modelsResponse());
};

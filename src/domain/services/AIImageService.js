import OpenAI from 'openai'
import { deletePublicFile, savePublicFile } from '../../lib/storage/local'

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY,
})

class AIImageService {
  async generateImage(prompt, style = 'photographic', variations = 1) {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error('OpenAI API key not configured')
    }

    const enhancedPrompt = this.buildPrompt(prompt, style)
    const images = []

    for (let i = 0; i < variations; i++) {
      try {
        const response = await openai.images.generate({
          model: 'dall-e-3',
          prompt: enhancedPrompt,
          n: 1,
          size: '1024x1024',
          quality: 'standard',
        })

        const imageUrl = response.data[0].url
        const storedUrl = await this.saveGeneratedImage(imageUrl, `ai-generated-${Date.now()}-${i}.png`)
        
        images.push({
          url: storedUrl,
          prompt: enhancedPrompt,
          style,
          generatedAt: new Date(),
        })
      } catch (error) {
        console.error(`Error generating image ${i + 1}:`, error)
        throw new Error(`Failed to generate image: ${error.message}`)
      }
    }

    return images
  }

  async saveGeneratedImage(imageUrl, filename) {
    const imageResponse = await fetch(imageUrl)
    if (!imageResponse.ok) {
      throw new Error('Failed to download generated image')
    }

    const buffer = Buffer.from(await imageResponse.arrayBuffer())
    return await savePublicFile({
      directory: 'ai-generated',
      filename,
      body: buffer,
    })
  }

  buildPrompt(prompt, style) {
    const stylePrompts = {
      photographic: 'professional product photography, studio lighting, clean background',
      lifestyle: 'lifestyle photography, natural setting, authentic environment',
      artistic: 'artistic style, creative composition, unique perspective',
      minimalist: 'minimalist style, simple composition, clean design',
    }

    const styleDescription = stylePrompts[style] || stylePrompts.photographic

    return `High-quality product image of ${prompt}. Style: ${styleDescription}. Professional e-commerce product photography, high resolution, detailed, commercial quality.`
  }

  async deleteImage(imageUrl) {
    try {
      const publicPath = imageUrl.startsWith('/uploads/')
        ? imageUrl
        : new URL(imageUrl).pathname

      await deletePublicFile(publicPath)
      return { success: true }
    } catch (error) {
      console.error('Error deleting image:', error)
      return { success: false, error: error.message }
    }
  }
}

export default new AIImageService()


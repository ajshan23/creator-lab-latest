import { NextRequest, NextResponse } from 'next/server';
import OpenAI from 'openai';

export async function POST(request: NextRequest) {
    const apiKey = process.env.OPENAI_API_KEY;

    if (!apiKey) {
        return NextResponse.json({ error: 'OpenAI API key not configured' }, { status: 500 });
    }

    try {
        const { prompt, size = '1024x1024', quality = 'hd' } = await request.json();

        if (!prompt) {
            return NextResponse.json({ error: 'Prompt is required' }, { status: 400 });
        }

        const openai = new OpenAI({ apiKey });

        const response = await openai.images.generate({
            model: 'dall-e-3',
            prompt,
            n: 1,
            size: size as '1024x1024' | '1792x1024' | '1024x1792',
            response_format: 'b64_json',
            quality: quality as 'standard' | 'hd',
        });

        if (response.data && response.data.length > 0 && response.data[0].b64_json) {
            return NextResponse.json({
                image: `data:image/png;base64,${response.data[0].b64_json}`
            });
        }

        return NextResponse.json({ error: 'No image data returned' }, { status: 500 });

    } catch (error: any) {
        console.error('OpenAI API Error:', error);
        return NextResponse.json({ error: error.message || 'Failed to generate image' }, { status: 500 });
    }
}

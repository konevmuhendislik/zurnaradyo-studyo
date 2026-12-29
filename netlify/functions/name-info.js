/**
 * Netlify Serverless Function
 * Gemini API anahtarını tarayıcıdan gizleyerek isim/rumuz bilgisini getirir.
 */
export async function handler(event) {
    // Sadece POST isteklerine izin ver
    if (event.httpMethod !== 'POST') {
        return {
            statusCode: 405,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: 'Sadece POST istekleri kabul edilir.' })
        };
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
        return {
            statusCode: 500,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ error: 'Sunucuda GROQ_API_KEY tanımlı değil.' })
        };
    }

    try {
        const body = JSON.parse(event.body || '{}');
        const cleanName = String(body.name || '').trim().slice(0, 40);

        if (!cleanName || cleanName.length < 2) {
            return {
                statusCode: 400,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ error: 'Geçerli bir isim veya rumuz gönderilmelidir.' })
            };
        }

        const apiUrl = 'https://api.groq.com/openai/v1/chat/completions';
        const prompt = `Canlı radyo yayınına "${cleanName}" adında (veya rumuzunda) bir konuk bağlandı. Bu isim veya rumuz hakkında tam olarak şu 3 maddede kısa, akıcı ve Türkçe bilgi ver:\n1- Gerçek bilgi: (Kökeni, anlamı veya çağrıştırdığı gerçek bilgi)\n2- Komik: (Radyo dinleyicilerini gülümsetecek tek cümlelik esprili bir yorum)\n3- İstatistik: (Eğer gerçek bir insan ismiyse Türkiye/dünya genelindeki yaygınlığı hakkında kısa tahmini istatistiki bilgi; rumuzsa "İnsan ismi değil ama radyo tarihindeki en karizmatik rumuzlardan biri!" gibi esprili bir istatistik)\nHer madde tek satır/tek cümle olsun, gereksiz giriş veya kapanış yazma.`;

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${apiKey}`
            },
            body: JSON.stringify({
                model: 'llama-3.3-70b-versatile',
                messages: [{ role: 'user', content: prompt }],
                temperature: 0.7,
                max_tokens: 300
            })
        });

        if (!response.ok) {
            let detail = '';
            try {
                const errJson = await response.json();
                detail = errJson?.error?.message || '';
            } catch (e) {}

            return {
                statusCode: response.status,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    error: 'Groq API yanıt vermedi.',
                    status: response.status,
                    detail
                })
            };
        }

        const result = await response.json();
        const text = result?.choices?.[0]?.message?.content?.trim() || '';

        if (!text) {
            return {
                statusCode: 502,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ error: 'Groq boş yanıt döndürdü.' })
            };
        }

        return {
            statusCode: 200,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text })
        };
    } catch (err) {
        return {
            statusCode: 500,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                error: 'İşlem sırasında bir hata oluştu.',
                detail: err?.message || 'Bilinmeyen hata'
            })
        };
    }
}

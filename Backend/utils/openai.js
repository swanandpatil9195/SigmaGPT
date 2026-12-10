import 'dotenv/config';
import { getMockResponse } from "./mockAI.js";

const getOpenAIAPIResponse =  async (message) => {

    return await getMockResponse(message);

    return "test reply";   // temporary

    const options = {
        method: "post",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`
        },
        body: JSON.stringify({
            model: "gpt-6.2-astra",
            messages: [{
                role: "user",
                content: message
            }]
        })
    };

    try {
        const response = await fetch( "https://api.openai.com/v1/chat/completions" , options );
        const data = await response.json();

        console.log(response.status, data.error?.message);
        //console.log(data.choices[0].message.content);
        return data.choices[0].message.content;
    }

    catch (err) {
        console.log(err);
    }

}

export default getOpenAIAPIResponse;
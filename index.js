require('dotenv').config();
const { Client, GatewayIntentBits } = require('discord.js');
const { google } = require('googleapis');

// Configuração do Bot
const client = new Client({ intents: [GatewayIntentBits.Guilds] });

// Configuração Google Sheets (Acesso via API)
// Para simplificar, usaremos uma API Key ou conta de serviço. 
// DICA: O ideal é usar Service Account, mas vamos focar na lógica de disparo.
async function getSheetData() {
    const auth = new google.auth.GoogleAuth({
        keyFile: 'credentials.json', // Você baixa este arquivo no Google Cloud
        scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
    const sheets = google.sheets({ version: 'v4', auth });
    const range = 'Disparo Discord!A2:G'; 
    const response = await sheets.spreadsheets.values.get({
        spreadsheetId: process.env.SPREADSHEET_ID,
        range: range,
    });
    return response.data.values || [];
}

async function updateSheetStatus(rowIdx, status, error = '') {
    const auth = new google.auth.GoogleAuth({
        keyFile: 'credentials.json',
        scopes: ['https://www.googleapis.com/auth/spreadsheets'],
    });
    const sheets = google.sheets({ version: 'v4', auth });
    const rowNum = rowIdx + 2; // +2 porque começa na A2
    await sheets.spreadsheets.values.update({
        spreadsheetId: process.env.SPREADSHEET_ID,
        range: `Disparo Discord!E${rowNum}:G${rowNum}`,
        valueInputOption: 'USER_ENTERED',
        resource: { values: [[status, new Date().toLocaleString(), error]] },
    });
}

client.once('ready', () => {
    console.log(`Bot logado como ${client.user.tag}`);
    // Roda a verificação a cada 1 minuto
    setInterval(checkAndSend, 60000);
    checkAndSend();
});

async function checkAndSend() {
    console.log('Verificando planilha...');
    const rows = await getSheetData();
    const now = new Date();

    for (let i = 0; i < rows.length; i++) {
        const [data, hora, nome, userId, status] = rows[i];

        if (status === 'ENVIADO') continue;

        // Lógica de tempo (Simplificada: assume formato DD/MM/YYYY HH:mm)
        const [day, month, year] = data.split('/');
        const scheduled = new Date(`${year}-${month}-${day}T${hora}:00`);

        if (scheduled <= now) {
            try {
                const user = await client.users.fetch(userId);
                const msg = `Olá, ${nome}!\n\nLembrete do treinamento *"RECICLAGEM DRE/FLUXO DE CAIXA/RELATORIO PAI"*.\nApós as aulas, você receberá o e-mail da prova em 20 min.`;
                
                await user.send(msg);
                await updateSheetStatus(i, 'ENVIADO');
                console.log(`DM enviada para ${nome}`);
                
                // Espera 2 segundos entre envios para evitar bloqueio
                await new Promise(resolve => setTimeout(resolve, 2000));
            } catch (err) {
                console.error(`Erro ao enviar para ${nome}:`, err.message);
                await updateSheetStatus(i, 'ERRO', err.message);
            }
        }
    }
}

client.login(process.env.DISCORD_TOKEN);
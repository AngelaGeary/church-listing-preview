// Serverless function to update church data in Airtable
// Only the details on the form can be changed, on one church's own record, and nothing of the record is sent back.
const TEXT_FIELDS = { 'Address': 1000, 'Meetings': 2000, 'Contact': 300, 'Phone': 200, 'Email': 300, 'Bibles': 300, 'Hymn books': 300, 'Website': 600, 'Notes': 1000 };
const RECORD_ID = /^rec[A-Za-z0-9]{14}$/;

function allowedFields(fields) {
  const out = {};
  for (const [name, max] of Object.entries(TEXT_FIELDS)) {
    if (typeof fields[name] === 'string') out[name] = fields[name].slice(0, max);
  }
  const image = Array.isArray(fields['Church image']) && fields['Church image'][0];
  if (image && /^https:\/\/res\.cloudinary\.com\/[^\s]+$/.test(String(image.url || ''))) out['Church image'] = [{ url: image.url }];
  return out;
}

exports.handler = async (event, context) => {
  // Only allow POST requests
  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      body: JSON.stringify({ error: 'Method not allowed' })
    };
  }

  const AIRTABLE_API_KEY = process.env.AIRTABLE_API_KEY;
  const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID || 'appSE6JqFAzvuFCoP';
  const AIRTABLE_TABLE_NAME = process.env.AIRTABLE_TABLE_NAME || 'Churches';

  if (!AIRTABLE_API_KEY) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'API key not configured' })
    };
  }

  try {
    const { recordId, fields } = JSON.parse(event.body);
    
    if (!RECORD_ID.test(String(recordId || '')) || !fields || typeof fields !== 'object') {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Missing recordId or fields' })
      };
    }

    // Automatically add timestamp and checkbox when user edits
    const updatedFields = allowedFields(fields);
    if (!Object.keys(updatedFields).length) {
      return {
        statusCode: 400,
        body: JSON.stringify({ error: 'Nothing to update' })
      };
    }
    updatedFields['Edited'] = new Date().toISOString().slice(0, 10);
    updatedFields['User has edited'] = true;

    // Update the record in Airtable
    const response = await fetch(
      `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/${encodeURIComponent(AIRTABLE_TABLE_NAME)}/${recordId}`,
      {
        method: 'PATCH',
        headers: {
          'Authorization': `Bearer ${AIRTABLE_API_KEY}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ fields: updatedFields })
      }
    );

    if (!response.ok) {
      console.error('Airtable API error:', response.status, await response.text());
      return {
        statusCode: response.status,
        body: JSON.stringify({ error: 'Failed to update church data in Airtable' })
      };
    }

    return {
      statusCode: 200,
      headers: {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*'
      },
      body: JSON.stringify({
        success: true
      })
    };

  } catch (error) {
    console.error('Error updating church data:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: 'Internal server error', message: error.message })
    };
  }
};

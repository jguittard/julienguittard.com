// CloudFront Function (viewer-request)
// 1. Redirige tout domaine non canonique (www, autres TLD) vers julienguittard.com
//    en 301, en conservant le chemin ET la query string
// 2. Réécrit les URL "propres" vers index.html pour l'origine S3 (ex: /en/ -> /en/index.html)

function buildQueryString(querystring) {
  var parts = [];
  for (var key in querystring) {
    var entry = querystring[key];
    if (entry.multiValue) {
      for (var i = 0; i < entry.multiValue.length; i++) {
        parts.push(key + '=' + entry.multiValue[i].value);
      }
    } else if (entry.value === '') {
      parts.push(key);
    } else {
      parts.push(key + '=' + entry.value);
    }
  }
  return parts.length > 0 ? '?' + parts.join('&') : '';
}

function handler(event) {
  var request = event.request;
  var host = request.headers.host.value;

  if (host !== 'julienguittard.com') {
    return {
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: {
        location: {
          value:
            'https://julienguittard.com' +
            request.uri +
            buildQueryString(request.querystring),
        },
      },
    };
  }

  if (request.uri.endsWith('/')) {
    request.uri += 'index.html';
  } else if (!request.uri.includes('.')) {
    request.uri += '/index.html';
  }

  return request;
}

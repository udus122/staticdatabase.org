import http from 'node:http'
import serve from 'serve-handler'

const port = Number(process.env.PORT || 8788)
http
  .createServer((req, res) =>
    serve(req, res, {
      public: 'dist',
      directoryListing: false,
      cleanUrls: true,
    }),
  )
  .listen(port, '127.0.0.1', () =>
    console.log('http://127.0.0.1:' + port + '/ja/'),
  )

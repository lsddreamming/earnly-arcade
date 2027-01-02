"""The little web server the browser tests use.

`python3 -m http.server` looks up this computer's network name before it starts.
On GitHub's Macs that takes about 37 seconds, and each test step starts a server,
so every group of phone tests lost over 11 minutes. This skips the lookup.
"""
import http.server
import socketserver


class Server(http.server.ThreadingHTTPServer):
    def server_bind(self):
        socketserver.TCPServer.server_bind(self)
        self.server_name, self.server_port = self.server_address[:2]


if __name__ == '__main__':
    with Server(('127.0.0.1', 4173), http.server.SimpleHTTPRequestHandler) as server:
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass

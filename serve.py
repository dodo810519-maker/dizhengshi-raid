"""本機開發用伺服器：在專案資料夾執行 py -3 serve.py，然後開 http://127.0.0.1:5173/

和 py -3 -m http.server 一樣是靜態檔案伺服器，只多加了「不要快取」的標頭，
這樣改了 js/ 裡的檔案後，重新整理就一定拿到新版本，不會出現舊檔案混搭新檔案的空白畫面。
"""

import sys
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer


class NoCacheHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        self.send_header("Pragma", "no-cache")
        self.send_header("Expires", "0")
        super().end_headers()

    def log_message(self, fmt, *args):
        if self.command != "GET" or "404" in str(args):
            super().log_message(fmt, *args)


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 5173
    server = ThreadingHTTPServer(("0.0.0.0", port), NoCacheHandler)
    print(f"地政士討伐錄 http://127.0.0.1:{port}/  （Ctrl+C 結束）")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()

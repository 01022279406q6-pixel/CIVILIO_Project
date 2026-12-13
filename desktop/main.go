//go:build windows

// Civilio 윈도우 실행 파일 — 한 파일짜리 게임(web/index.html)을 exe 안에 넣고,
// 내 컴퓨터 안에서만 열리는 주소(127.0.0.1)로 띄워 WebView2 창에 보여 준다.
// 저장(localStorage)은 %LOCALAPPDATA%\Civilio 에 남아 다음 실행 때도 이어진다.
// WebView2 런타임이 없으면 기본 브라우저로 연다.
package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"syscall"
	"unsafe"

	webview2 "github.com/jchv/go-webview2"
)

func msgBox(title, text string) {
	u := syscall.NewLazyDLL("user32.dll").NewProc("MessageBoxW")
	t, _ := syscall.UTF16PtrFromString(title)
	m, _ := syscall.UTF16PtrFromString(text)
	u.Call(0, uintptr(unsafe.Pointer(m)), uintptr(unsafe.Pointer(t)), 0x40)
}

func main() {
	url, running, err := serve()
	if running {
		msgBox("Civilio", "Civilio 가 이미 실행 중입니다.\n작업 표시줄에서 열린 창을 찾아 주세요.")
		return
	}
	if err != nil {
		msgBox("Civilio", "게임을 띄울 포트(47811~47815)를 열 수 없습니다.")
		return
	}
	data := filepath.Join(os.Getenv("LOCALAPPDATA"), "Civilio")
	os.MkdirAll(data, 0o755)
	w := webview2.NewWithOptions(webview2.WebViewOptions{
		AutoFocus:     true,
		DataPath:      data,
		WindowOptions: webview2.WindowOptions{Title: "Civilio — 픽셀 영지", Width: 1440, Height: 900, IconId: 1, Center: true},
	})
	if w == nil {
		// WebView2 런타임이 없음 → 기본 브라우저로 열고, 창을 닫을 때까지 서버 유지
		exec.Command("rundll32", "url.dll,FileProtocolHandler", url).Start()
		msgBox("Civilio", "이 PC에 Microsoft Edge WebView2 런타임이 없어 기본 브라우저로 게임을 열었습니다.\n\n이 창의 [확인]을 누르면 게임 서버가 꺼집니다 — 다 놀고 나서 누르세요.\n(WebView2 런타임을 설치하면 전용 창으로 열립니다.)")
		return
	}
	defer w.Destroy()
	w.Navigate(url)
	w.Run()
}

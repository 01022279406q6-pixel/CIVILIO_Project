package main

import (
	_ "embed"
	"fmt"
	"net"
	"net/http"
	"time"
)

//go:embed web/index.html
var page []byte

// 주소(포트)가 바뀌면 저장 위치도 바뀌므로 늘 같은 포트를 먼저 씀
var ports = []int{47811, 47812, 47813, 47814, 47815}

// 이미 Civilio 가 그 포트에서 돌고 있는지
func ours(port int) bool {
	c := http.Client{Timeout: 700 * time.Millisecond}
	r, err := c.Get(fmt.Sprintf("http://127.0.0.1:%d/civilio-ping", port))
	if err != nil {
		return false
	}
	r.Body.Close()
	return r.Header.Get("X-Civilio") == "1"
}

// 비어 있는 첫 포트에서 게임을 띄움. 이미 Civilio 가 떠 있으면 running=true
func serve() (url string, running bool, err error) {
	var ln net.Listener
	port := 0
	for _, p := range ports {
		l, e := net.Listen("tcp", fmt.Sprintf("127.0.0.1:%d", p))
		if e == nil {
			ln, port = l, p
			break
		}
		if ours(p) {
			return "", true, nil
		}
	}
	if ln == nil {
		return "", false, fmt.Errorf("no port")
	}
	mux := http.NewServeMux()
	mux.HandleFunc("/", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Civilio", "1")
		if r.URL.Path != "/" && r.URL.Path != "/index.html" {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("Cache-Control", "no-store")
		w.Write(page)
	})
	go http.Serve(ln, mux)
	return fmt.Sprintf("http://127.0.0.1:%d/?app=win", port), false, nil
}

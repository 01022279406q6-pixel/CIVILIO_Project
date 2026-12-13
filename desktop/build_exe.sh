#!/usr/bin/env bash
# Windows 실행 파일(Civilio.exe) + zip 만들기 — 먼저 python3 build.py 로 build/kingdom_single.html 을 만든 뒤 실행
# 필요: Go 1.22+ · go-winres (go install github.com/tc-hib/go-winres@latest)
set -euo pipefail
cd "$(dirname "$0")"
VER=$(grep -o "GAME_VERSION = '[^']*'" ../src/game1.js | cut -d"'" -f2)
mkdir -p web dist
cp ../build/kingdom_single.html web/index.html
WINRES=${WINRES:-$(command -v go-winres || echo "$(go env GOPATH)/bin/go-winres")}
N=${VER#v}; [[ $N =~ ^[0-9]+\.[0-9]+$ ]] && N=$N.0
sed -i -E "s/\"(file_version|product_version)\": \"[0-9.]+\"/\"\1\": \"$N.0\"/; s/\"version\": \"[0-9.]+\"/\"version\": \"$N.0\"/; s/\"(ProductVersion|FileVersion)\": \"[^\"]*\"/\"\1\": \"${VER#v}\"/" winres/winres.json
"$WINRES" make --arch amd64
GOOS=windows GOARCH=amd64 CGO_ENABLED=0 go build -trimpath -ldflags "-H windowsgui -s -w" -o dist/Civilio.exe .
cp README_KO.txt "dist/읽어주세요.txt"
sed -i "s/{VER}/$VER/g" "dist/읽어주세요.txt"
rm -f "../build/Civilio-windows.zip"; mkdir -p ../downloads
python3 -c "import zipfile,sys; z=zipfile.ZipFile(sys.argv[1],'w',zipfile.ZIP_DEFLATED,compresslevel=9); [z.write('dist/'+n,n) for n in sys.argv[2:]]; z.close()" ../build/Civilio-windows.zip Civilio.exe 읽어주세요.txt   # 파이썬 zipfile: 한글 파일 이름에 UTF-8 표시를 붙여 윈도우 탐색기에서도 안 깨짐
ls -l dist/Civilio.exe ../build/Civilio-windows.zip
cp ../build/Civilio-windows.zip ../downloads/Civilio-windows.zip   # Vercel 이 public/download/ 으로 내보냄

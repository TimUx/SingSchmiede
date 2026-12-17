@echo off
rem SingSchmiede starten (Windows) – öffnet das Steuerpult in Microsoft Edge im App-Modus
set "APP=%~dp0index.html"
set "URL=file:///%APP:\=/%"
where chrome >nul 2>nul && (start "" chrome --enable-features=FullscreenPopupWindows --app="%URL%" & goto :eof)
start "" msedge --enable-features=FullscreenPopupWindows --app="%URL%"

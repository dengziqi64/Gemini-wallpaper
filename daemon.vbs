Set WshShell = CreateObject("WScript.Shell")
appData = WshShell.ExpandEnvironmentStrings("%APPDATA%")
localAppData = WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%")
WshShell.CurrentDirectory = appData & "\AntigravityCustomCache\wallpaper-engine"
Set env = WshShell.Environment("Process")
env("ELECTRON_RUN_AS_NODE") = "1"
WshShell.Run """" & localAppData & "\Programs\antigravity\Antigravity.exe"" server.js", 0, False

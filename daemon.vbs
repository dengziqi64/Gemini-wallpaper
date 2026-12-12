Set WshShell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
appData = WshShell.ExpandEnvironmentStrings("%APPDATA%")
localAppData = WshShell.ExpandEnvironmentStrings("%LOCALAPPDATA%")
programFiles = WshShell.ExpandEnvironmentStrings("%ProgramFiles%")
WshShell.CurrentDirectory = appData & "\AntigravityCustomCache\wallpaper-engine"

nodeCandidates = Array( _
  programFiles & "\nodejs\node.exe", _
  localAppData & "\Programs\nodejs\node.exe" _
)
launched = False
For Each candidate In nodeCandidates
  If fso.FileExists(candidate) Then
    WshShell.Run """" & candidate & """ server.js", 0, False
    launched = True
    Exit For
  End If
Next

If Not launched Then
  Set env = WshShell.Environment("Process")
  env("ELECTRON_RUN_AS_NODE") = "1"
  WshShell.Run """" & localAppData & "\Programs\antigravity\Antigravity.exe"" server.js", 0, False
End If

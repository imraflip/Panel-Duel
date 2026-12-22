param([int]$Port = 9333)
# Relays Chrome DevTools Protocol messages between stdio (WSL side) and the Windows Chrome debug port.
$ErrorActionPreference = 'Stop'
$ver = Invoke-RestMethod -Uri "http://127.0.0.1:$Port/json/version" -UseBasicParsing
$ws = New-Object System.Net.WebSockets.ClientWebSocket
$ws.Options.KeepAliveInterval = [TimeSpan]::FromSeconds(20)
$ws.ConnectAsync([Uri]$ver.webSocketDebuggerUrl, [Threading.CancellationToken]::None).Wait()
$utf8 = New-Object System.Text.UTF8Encoding($false)
$stdin = New-Object System.IO.StreamReader([Console]::OpenStandardInput(), $utf8)
$stdout = New-Object System.IO.StreamWriter([Console]::OpenStandardOutput(), $utf8)
$buf = New-Object byte[] 1048576
$ms = New-Object System.IO.MemoryStream
$recvTask = $null
$lineTask = $stdin.ReadLineAsync()
while ($ws.State -eq 'Open') {
  if ($recvTask -eq $null) { $recvTask = $ws.ReceiveAsync((New-Object System.ArraySegment[byte] -ArgumentList @(,$buf)), [Threading.CancellationToken]::None) }
  [void][Threading.Tasks.Task]::WaitAny(@($recvTask, $lineTask), 200)
  if ($recvTask.IsCompleted) {
    $r = $recvTask.Result; $recvTask = $null
    if ($r.MessageType -eq 'Close') { break }
    $ms.Write($buf, 0, $r.Count)
    if ($r.EndOfMessage) {
      $text = $utf8.GetString($ms.ToArray()); $ms.SetLength(0)
      $stdout.Write($text + "`n"); $stdout.Flush()
    }
  }
  if ($lineTask.IsCompleted) {
    $line = $lineTask.Result
    if ($line -eq $null) { break }
    $bytes = $utf8.GetBytes($line)
    $ws.SendAsync((New-Object System.ArraySegment[byte] -ArgumentList @(,$bytes)), 'Text', $true, [Threading.CancellationToken]::None).Wait()
    $lineTask = $stdin.ReadLineAsync()
  }
}

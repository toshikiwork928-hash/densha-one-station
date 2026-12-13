# Windows の端末音声から駅の文節を生成し、無音の余白を挟んで一つの音声にする。
param([string]$Ffmpeg = 'ffmpeg')
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
$work = 'node_modules/.cache/platform-speech'
New-Item -ItemType Directory -Force $work, 'assets/platform' | Out-Null
& node_modules/.bin/esbuild.cmd scripts/platform-phrases.ts --bundle --platform=node --format=esm --outfile="$work/phrases.mjs"
if ($LASTEXITCODE) { throw '文節のビルドに失敗しました。' }
$phrases = node "$work/phrases.mjs" | ConvertFrom-Json
if ($LASTEXITCODE -or !$phrases) { throw '文節を取得できません。' }
Add-Type -AssemblyName System.Speech
$format = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(22050, 16, 1)
$voice = [System.Speech.Synthesis.SpeechSynthesizer]::new()
$stream = [IO.File]::Create((Join-Path $PWD "$work/station.pcm"))
$index = [ordered]@{}
try {
  foreach ($p in $phrases) {
    $voice.SelectVoice($(if ($p.english) { 'Microsoft Zira Desktop' } else { 'Microsoft Haruka Desktop' }))
    $voice.Rate = 1
    $memory = [IO.MemoryStream]::new()
    $voice.SetOutputToAudioStream($memory, $format)
    $voice.Speak($p.text)
    $voice.SetOutputToNull()
    $bytes = $memory.ToArray()
    $memory.Dispose()
    $start = 0
    $end = $bytes.Length
    while ($start -lt $end -and [Math]::Abs([int][BitConverter]::ToInt16($bytes, $start)) -lt 80) { $start += 2 }
    while ($end -gt $start -and [Math]::Abs([int][BitConverter]::ToInt16($bytes, $end - 2)) -lt 80) { $end -= 2 }
    if ($end -le $start) { throw "無音の文節 $($p.key)" }
    $start = [Math]::Max(0, $start - 2206)
    $end = [Math]::Min($bytes.Length, $end + 3528)
    $index[$p.key] = @(($stream.Position / 2), (($end - $start) / 2))
    $stream.Write($bytes, $start, $end - $start)
    $stream.Write([byte[]]::new(4410), 0, 4410)
  }
} finally {
  $stream.Dispose()
  $voice.Dispose()
}
& $Ffmpeg -hide_banner -loglevel error -y -f s16le -ar 22050 -ac 1 -i "$work/station.pcm" -b:a 48k assets/platform/announcements.mp3
if ($LASTEXITCODE) { throw '音声の圧縮に失敗しました。' }
$index | ConvertTo-Json -Compress | Set-Content -Encoding utf8 assets/platform/offsets.json
Write-Output "$($index.Count) 件の駅放送を生成しました。"

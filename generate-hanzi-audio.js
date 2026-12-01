'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');
const lessons = require('./hanzi-data.js');
const output = path.join(__dirname,'hanzi-audio');
const ffmpeg = process.env.FFMPEG || 'C:/Users/Administrator/AppData/Local/JianyingPro/Apps/8.9.0.13361/ffmpeg.exe';
const sources = {};
for (const lesson of lessons) {
    for (const text of [
        `${lesson.partner}说：${lesson.mission}`,
        lesson.game.instruction, lesson.game.success,
        `这个字读${lesson.char}。${lesson.meaning}`,
        lesson.application, `${lesson.ending} ${lesson.cloze}`,
        `请找${lesson.char}。`, '看看这个字，哪幅图里有它？'
    ]) sources[text] = `hanzi-audio/${crypto.createHash('sha256').update(text).digest('hex').slice(0,20)}.m4a`;
}
fs.mkdirSync(output,{recursive:true});
const jobsFile = path.join(output,'.jobs.json');
fs.writeFileSync(jobsFile,JSON.stringify(Object.entries(sources).map(([text,src]) => ({text,file:path.join(__dirname,src)}))));
const script = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
$voice = $speaker.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -eq 'zh-CN' } | Select-Object -First 1
if (!$voice) { throw 'No installed Chinese voice' }
$voiceName = $voice.VoiceInfo.Name
$speaker.Dispose()
$jobs = Get-Content -LiteralPath $env:HANZI_AUDIO_JOBS -Raw -Encoding UTF8 | ConvertFrom-Json
$count = 0
foreach ($job in $jobs) {
    if ((Test-Path -LiteralPath $job.file) -and (Get-Item -LiteralPath $job.file).Length -gt 1000) { continue }
    $wav = $job.file + '.wav'
    $part = $job.file + '.part'
    $speaker = New-Object System.Speech.Synthesis.SpeechSynthesizer
    $speaker.SelectVoice($voiceName)
    $speaker.Rate = -1
    $speaker.SetOutputToWaveFile($wav)
    $speaker.Speak($job.text)
    $speaker.Dispose()
    & $env:HANZI_AUDIO_FFMPEG -hide_banner -loglevel error -y -i $wav -ac 1 -ar 24000 -c:a aac -b:a 48k -f mp4 -movflags +faststart $part
    if ($LASTEXITCODE -ne 0 -or (Get-Item -LiteralPath $part).Length -lt 1000) { throw ('Audio encoding failed: ' + $job.file) }
    Move-Item -LiteralPath $part -Destination $job.file -Force
    Remove-Item -LiteralPath $wav
    $count++
    if ($count % 100 -eq 0 -or $count -eq $jobs.Count) { Write-Output ($count.ToString() + '/' + $jobs.Count) }
}
`;
console.log(`Generating ${Object.keys(sources).length} local Chinese clips`);
execFileSync('powershell.exe',['-NoProfile','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],{stdio:'inherit',env:{...process.env,HANZI_AUDIO_JOBS:jobsFile,HANZI_AUDIO_FFMPEG:ffmpeg}});
fs.writeFileSync(path.join(__dirname,'hanzi-audio-data.js'),'window.HanziAudioSources = '+JSON.stringify(sources)+';\n');
fs.unlinkSync(jobsFile);
for (const file of fs.readdirSync(output)) if (file.endsWith('.part')) fs.unlinkSync(path.join(output,file));
console.log('Hanzi audio catalog ready');

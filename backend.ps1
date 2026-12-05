function Get-MetronomHtml {
  return ([IO.File]::ReadAllText((Join-Path $root 'metronom/index.html'),[Text.Encoding]::UTF8)).Replace('<head>','<head><meta name="metronom-sync" content="/api/metronom/state">')
}
function Render-MetronomWrapper {
  $template=@'
<!doctype html><html lang="ru" class="metronom-host"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><title>Метроном ДПДГ — Dash amo</title>
<style>.metronom-frame{display:block;width:100%;height:100dvh;border:0}body.with-dash-sidebar{padding-top:0;padding-bottom:0}.metronom-frame.is-focused{position:fixed;inset:0;z-index:10000;height:100dvh!important;margin:0!important}body.metronom-focused{overflow:hidden}@media(max-width:900px){.metronom-frame{margin-top:60px}}html.metronom-host{--bg:#edf9fc!important;--panel:#f8feff!important;--text:#0d4653!important;--ink:#0d4653!important;--muted:#466c78!important;--line:#c7e2e8!important;--accent:#23768c!important;--accent-2:#b7dfe7!important;color-scheme:light!important}html.metronom-host body{margin:0;background:#edf9fc!important;color:#0d4653}html.metronom-host #dash-theme-toggle{display:none!important}html.metronom-host .dash-sidebar{background:#f8feff;border-color:#c7e2e8}</style></head>
<body><iframe class="metronom-frame" srcdoc="__METRONOM_APP__" title="Метроном ДПДГ и установки" allow="fullscreen" allowfullscreen></iframe>
<script>(()=>{const frame=document.querySelector(".metronom-frame");function size(){frame.contentWindow.postMessage({type:"metronom-host-height",height:innerHeight},location.origin)}frame.addEventListener("load",size);window.addEventListener("resize",size);window.addEventListener("message",event=>{const data=event.data;if(event.source===frame.contentWindow&&event.origin===location.origin&&data?.type==="metronom-scroll-top"){window.scrollTo(0,Math.max(0,frame.offsetTop-60));return}if(event.source!==frame.contentWindow||event.origin!==location.origin||data?.type!=="metronom-size"||!Number.isFinite(data.height)||data.height<1||data.height>250000)return;frame.classList.toggle("is-focused",data.focus===true);document.body.classList.toggle("metronom-focused",data.focus===true);if(!data.focus)frame.style.height=data.height+"px";});size()})();</script></body></html>
'@
  return $template.Replace('__METRONOM_APP__',(HtmlEncode (Get-MetronomHtml)))
}
function Invoke-MetronomStore($Payload) {
  $start = New-Object System.Diagnostics.ProcessStartInfo
  if ($env:OS -eq 'Windows_NT') {
    # Both localhost and the public site use the same private store on Timeweb.
    $start.FileName = Join-Path $env:WINDIR 'System32/OpenSSH/ssh.exe'
    $start.Arguments = '-o BatchMode=yes -o ConnectTimeout=5 hermes-tw sudo -n -u dashamo python3 /opt/dashamo/app/metronom/store.py'
  } else {
    $start.FileName = '/usr/bin/python3'
    $start.Arguments = '"' + (Join-Path $root 'metronom/store.py') + '"'
  }
  $start.UseShellExecute=$false; $start.CreateNoWindow=$true
  $start.RedirectStandardInput=$true; $start.RedirectStandardOutput=$true; $start.RedirectStandardError=$true
  $start.StandardOutputEncoding=New-Object Text.UTF8Encoding($false)
  $process=New-Object System.Diagnostics.Process; $process.StartInfo=$start
  try {
    [void]$process.Start()
    $output=$process.StandardOutput.ReadToEndAsync(); $errors=$process.StandardError.ReadToEndAsync()
    $bytes=[Text.Encoding]::UTF8.GetBytes(($Payload|ConvertTo-Json -Depth 20 -Compress))
    $process.StandardInput.BaseStream.Write($bytes,0,$bytes.Length); $process.StandardInput.Close()
    if (-not $process.WaitForExit(12000)) { $process.Kill(); throw 'Store timeout' }
    $value=$output.GetAwaiter().GetResult()|ConvertFrom-Json
    if ($process.ExitCode -ne 0 -or -not $value.ok) { throw 'Store unavailable' }
    return $value
  } finally { $process.Dispose() }
}
function Invoke-MetronomRoute($Request,$Response,[string]$Role) {
  $Response.Headers['Cache-Control']='no-store'
  if ($Role -ne 'admin') { Send-JsonResponse $Response @{error='Admin required'} 403; return }
  try {
    if ($Request.HttpMethod -eq 'GET') { $payload=@{action='get'} }
    elseif ($Request.HttpMethod -eq 'POST') {
      if ([string]$Request.Headers['Content-Type'] -notmatch '^application/json(?:;|$)' -or $Request.ContentLength64 -gt 2000000) { Send-JsonResponse $Response @{error='Invalid request'} 400; return }
      $payload=Read-Body $Request|ConvertFrom-Json
      if ($payload.action -ne 'mutate') { Send-JsonResponse $Response @{error='Invalid action'} 400; return }
    } else { Send-JsonResponse $Response @{error='Method not allowed'} 405; return }
    $result=Invoke-MetronomStore $payload
    $status=if($result.conflict){409}else{200}
    Send-JsonResponse $Response $result $status
  } catch { Send-JsonResponse $Response @{error='Общий список временно недоступен. Изменения сохранены на устройстве.'} 503 }
}

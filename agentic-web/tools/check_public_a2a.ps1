# Public read-only A2A v1 diagnostic. Run from Windows PowerShell.
# Fixed endpoints and requests, no credentials, no applicant data, no apply actions.
$ErrorActionPreference = 'Stop'
function Invoke-PublicA2ARead {
    param([string]$CardUrl,[string]$ExpectedEndpoint,[string]$Skill,[hashtable]$Data)
    $card = Invoke-RestMethod -Uri $CardUrl -TimeoutSec 15 -MaximumRedirection 0
    $interface = @($card.supportedInterfaces | Where-Object {$_.protocolBinding -eq 'JSONRPC' -and $_.protocolVersion -eq '1.0'})[0]
    if($interface.url -ne $ExpectedEndpoint -or $card.securitySchemes -or $card.securityRequirements -or -not($card.skills.id -contains $Skill)){
        throw 'Expected public interface or capability changed; no message sent.'
    }
    $request = @{jsonrpc='2.0';id=1;method='SendMessage';params=@{message=@{messageId=[guid]::NewGuid().ToString();role='ROLE_USER';parts=@(@{data=$Data;mediaType='application/json'})}}}
    $res = Invoke-WebRequest -Uri $ExpectedEndpoint -Method Post -ContentType 'application/json' -Headers @{'A2A-Version'='1.0'} -Body ($request|ConvertTo-Json -Depth 10 -Compress) -TimeoutSec 30 -MaximumRedirection 0
    $reply = $res.Content|ConvertFrom-Json
    if($reply.error){throw ('A2A protocol error: '+$reply.error.code)}
    if($res.StatusCode -ne 200 -or $reply.id -ne 1 -or $reply.result.message.role -ne 'ROLE_AGENT'){throw 'Unexpected protocol response'}
    Write-Host "Actual HTTP $($res.StatusCode) from $ExpectedEndpoint"
    return @($reply.result.message.parts | Where-Object {$_.mediaType -eq 'application/json'})[0].data
}
$directory=Invoke-PublicA2ARead -CardUrl 'https://a2acards.com/.well-known/agent-card.json' -ExpectedEndpoint 'https://a2acards.com/a2a/v1' -Skill 'discover-agent-cards' -Data @{skill='discover-agent-cards';query='jobs';binding='JSONRPC';v1Valid=$true;reachable=$true;limit=5}
Write-Host "Directory matches: $($directory.total)"
$directory.results|Select-Object name,cardUrl,v1Valid,reachable|Format-Table
$jobs=Invoke-PublicA2ARead -CardUrl 'https://api.farro.im/.well-known/agent-card.json' -ExpectedEndpoint 'https://api.farro.im/a2a' -Skill 'search_jobs' -Data @{skill='search_jobs';arguments=@{q='research intern';limit=3}}
$jobs.jobs|Select-Object title,company,location,posted_at,apply_url|Format-List
Write-Host "Results are operator-reported, not independently verified open jobs or eligibility. Nothing applied for."

param(
  [Parameter(Mandatory = $true)][string]$InputDocx,
  [Parameter(Mandatory = $true)][string]$OutputPdf,
  [Parameter(Mandatory = $true)][string]$StatusFile
)

$ErrorActionPreference = 'Stop'
$word = $null
$document = $null

try {
  Set-Content -LiteralPath $StatusFile -Value 'opening' -Encoding UTF8
  $word = New-Object -ComObject Word.Application
  $word.Visible = $false
  $word.DisplayAlerts = 0
  $word.AutomationSecurity = 3
  $document = $word.Documents.Open(
    $InputDocx, $false, $true, $false, '', '', $false, '', '', 0, 65001,
    $false, $false, 0, $true
  )
  Set-Content -LiteralPath $StatusFile -Value 'exporting' -Encoding UTF8
  $document.ExportAsFixedFormat($OutputPdf, 17)
  Set-Content -LiteralPath $StatusFile -Value 'complete' -Encoding UTF8
} catch {
  Set-Content -LiteralPath $StatusFile -Value "error: $($_.Exception.Message)" -Encoding UTF8
  exit 1
} finally {
  if ($null -ne $document) {
    $document.Close($false)
  }
  if ($null -ne $word) {
    $word.Quit()
  }
}

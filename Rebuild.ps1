$ErrorActionPreference='Stop'
$projectDir=$PSScriptRoot
$page=Join-Path $projectDir 'build\CET6-Studio.html'
$resourcePath=Join-Path $projectDir 'build\study-page.gz'
[IO.File]::WriteAllText((Join-Path $projectDir 'build\media.tsv'), '')
$inputFile=[IO.File]::OpenRead($page)
try {
    $outFile=[IO.File]::Create($resourcePath)
    try {
        $gzip=[IO.Compression.GZipStream]::new($outFile,[IO.Compression.CompressionMode]::Compress)
        try { $inputFile.CopyTo($gzip) } finally { $gzip.Dispose() }
    } finally { $outFile.Dispose() }
} finally { $inputFile.Dispose() }
$compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (!(Test-Path -LiteralPath $compiler)) { $compiler=Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
& $compiler /nologo /target:winexe /optimize+ /codepage:65001 ("/out:"+(Join-Path $projectDir 'build\Shiye-Demo.exe')) ("/resource:"+$resourcePath+",StudyPage") ("/resource:"+(Join-Path $projectDir 'build\media.tsv')+",PaperFiles") ("/win32icon:"+(Join-Path $PSScriptRoot 'studio.ico')) /reference:System.Windows.Forms.dll /reference:System.Web.dll /reference:System.Drawing.dll (Join-Path $PSScriptRoot 'Desktop.cs') (Join-Path $PSScriptRoot 'PaperFiles.cs')
if ($LASTEXITCODE -ne 0) { throw 'Build failed.' }

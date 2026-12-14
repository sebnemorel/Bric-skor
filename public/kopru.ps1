# =====================================================================
# Briç Skor Akdeniz · Magic Contest köprüsü
#
# Telefonlardan gelen onaylı skorları Magic Contest'in .bws dosyasına (ReceivedData tablosu)
# Bridgemate'in yazdığı biçimde yazar. Magic Contest skorları Bridgemate'ten gelmiş gibi okur.
#
# Ters yön: Magic Contest'te "Current standing" yazdırılınca Outbox klasörüne düşen board sayfalarını
# (magiccontest-1.htm, -2.htm …) okur ve her board'un Magic Contest sonucunu uygulamaya gönderir.
# Sadece bu turnuvanın sayfaları alınır (sayfadaki tarih + ad, .bws dosyasının adıyla eşleşmeli).
#
# Çalıştırma (bu dosyanın olduğu klasörde PowerShell aç):
#   powershell -ExecutionPolicy Bypass -File .\kopru.ps1
# Durdurmak için: Ctrl+C. Tekrar başlatınca kaldığı yerden devam eder.
#
# Bu dosya hakem panelinde her turnuva için hazırlanır; aşağıdaki bilgiler o turnuvaya aittir.
# =====================================================================
param([string]$BwsPath)

$SupabaseUrl    = '__URL__'
$AnonKey        = '__KEY__'
$TournamentId   = '__TID__'
$TournamentName = '__NAME__'
$Section        = __SECTION__
$HakemSecret    = '__SECRET__'
$PollSeconds    = 5

$ErrorActionPreference = 'Stop'
try { [Console]::OutputEncoding = [System.Text.Encoding]::UTF8 } catch { }
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12

# Access (.bws) sürücüsü 32-bit PowerShell'de her Windows'ta vardır: gerekirse 32-bit'te yeniden başlat
if ([Environment]::Is64BitProcess) {
  $ps32 = Join-Path $env:SystemRoot 'SysWOW64\WindowsPowerShell\v1.0\powershell.exe'
  if (Test-Path $ps32) {
    $relaunch = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $PSCommandPath)
    if ($BwsPath) { $relaunch += @('-BwsPath', $BwsPath) }
    & $ps32 @relaunch
    exit $LASTEXITCODE
  }
}

function Say($text, $color = 'Gray') {
  Write-Host ('[{0}] {1}' -f (Get-Date -Format 'HH:mm:ss'), $text) -ForegroundColor $color
}

Write-Host ''
Write-Host '  Briç Skor Akdeniz · Magic Contest köprüsü' -ForegroundColor Green
Write-Host ('  Turnuva: {0} · Bölüm {1}' -f $TournamentName, $Section)
Write-Host ''

# ---------------- .bws dosyasını seç ----------------
if (-not $BwsPath) {
  Add-Type -AssemblyName System.Windows.Forms
  Add-Type -AssemblyName System.Drawing
  $dlg = New-Object System.Windows.Forms.OpenFileDialog
  $dlg.Filter = 'Bridgemate dosyası (*.bws)|*.bws|Tüm dosyalar (*.*)|*.*'
  $dlg.Title = "Magic Contest'in bu turnuva için oluşturduğu .bws dosyasını seç"
  $inbox = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Magic Contest Inbox'
  if (Test-Path $inbox) {
    $dlg.InitialDirectory = $inbox
    # En yeni .bws dosyası hazır seçili gelsin: çoğu zaman sadece "Aç"a basmak yeter
    $newest = Get-ChildItem -Path $inbox -Filter '*.bws' -File -ErrorAction SilentlyContinue | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    if ($newest) { $dlg.FileName = $newest.Name }
  }
  Say 'Dosya seçme penceresi açıldı (en yeni .bws seçili).' 'Cyan'
  # Pencere diğer pencerelerin arkasında kalmasın: en üstte duran görünmez bir sahip pencere kullan
  $owner = New-Object System.Windows.Forms.Form
  $owner.TopMost = $true
  $owner.ShowInTaskbar = $false
  $owner.StartPosition = 'CenterScreen'
  $owner.Size = New-Object System.Drawing.Size(1, 1)
  $owner.Opacity = 0
  $owner.Show()
  $owner.Activate()
  $picked = $dlg.ShowDialog($owner)
  $owner.Close()
  if ($picked -ne [System.Windows.Forms.DialogResult]::OK) { Say 'Dosya seçilmedi, çıkılıyor.' 'Yellow'; exit 1 }
  $BwsPath = $dlg.FileName
}
if (-not (Test-Path $BwsPath)) { Say "Dosya bulunamadı: $BwsPath" 'Red'; exit 1 }
Say "Dosya: $BwsPath"

# ---------------- Veritabanı bağlantısı ----------------
function Open-Bws($path) {
  foreach ($prov in @('Microsoft.ACE.OLEDB.16.0', 'Microsoft.ACE.OLEDB.12.0', 'Microsoft.Jet.OLEDB.4.0')) {
    try {
      $c = New-Object System.Data.OleDb.OleDbConnection("Provider=$prov;Data Source=$path;Mode=Share Deny None;")
      $c.Open()
      return $c
    } catch { }
  }
  throw 'Access sürücüsü bulunamadı ya da dosya açılamadı. (Dosya başka bir programda kilitli olabilir.)'
}

function New-Cmd($conn, [string]$sql, [object[]]$values) {
  $cmd = $conn.CreateCommand()
  $cmd.CommandText = $sql
  foreach ($v in $values) {
    $p = $cmd.CreateParameter()
    if ($v -is [datetime]) { $p.OleDbType = [System.Data.OleDb.OleDbType]::Date }
    elseif ($v -is [bool]) { $p.OleDbType = [System.Data.OleDb.OleDbType]::Boolean }
    elseif ($v -is [int]) { $p.OleDbType = [System.Data.OleDb.OleDbType]::Integer }
    else { $p.OleDbType = [System.Data.OleDb.OleDbType]::VarWChar }
    $p.Value = $v
    [void]$cmd.Parameters.Add($p)
  }
  return $cmd
}

$conn = Open-Bws $BwsPath
try {
  $n = [int](New-Cmd $conn 'SELECT COUNT(*) FROM RoundData WHERE [Section] = ?' @([int]$Section)).ExecuteScalar()
} catch {
  Say 'Bu dosya bir Bridgemate (.bws) dosyası gibi görünmüyor: RoundData tablosu yok.' 'Red'; exit 1
}
if ($n -eq 0) { Say "Bu dosyada $Section numaralı bölümün hareketi yok. Hakem panelinde açtığın dosyayı seçtiğinden emin ol." 'Red'; exit 1 }
$conn.Close()
Say "Bağlantı tamam: bölüm $Section, $n masa-tur satırı." 'Green'

# ---------------- Durum dosyası (hangi skor hangi kayda yazıldı) ----------------
$statePath = "$BwsPath.kopru.json"
$state = @{}
if (Test-Path $statePath) {
  $saved = Get-Content $statePath -Raw -Encoding UTF8 | ConvertFrom-Json
  foreach ($prop in $saved.PSObject.Properties) { $state[$prop.Name] = @{ id = [int]$prop.Value.id; sig = [string]$prop.Value.sig } }
  Say ("Önceki çalışmadan {0} skor hatırlandı." -f $state.Count)
}
function Save-State {
  ($state | ConvertTo-Json -Depth 3) | Set-Content -Path $statePath -Encoding UTF8
}

# ---------------- Skoru Bridgemate biçimine çevir (src/mc/received.ts ile aynı kurallar) ----------------
function To-Record($r) {
  $rec = @{
    Table = [int]$r.table_no; Round = [int]$r.round; Board = [int]$r.board
    PairNS = [int]$r.ns; PairEW = [int]$r.ew
    Declarer = 0; Seat = ''; Contract = 'PASS'; Result = ''; Lead = ''
  }
  # Hakem kararı (yapay skor): kontrat yok ve pas değil → Magic Contest'e gönderilmez, orada elle girilir
  if (-not $r.passed -and $null -eq $r.contract) { return $null }
  if ($r.passed -or $null -eq $r.contract -or $null -eq $r.tricks) { return $rec }
  $c = $r.contract
  $dbl = ''
  if ([string]$c.doubling -eq 'XX') { $dbl = ' xx' } elseif ([string]$c.doubling -eq 'X') { $dbl = ' x' }
  $diff = [int]$r.tricks - ([int]$c.level + 6)
  if ($diff -eq 0) { $res = '=' } elseif ($diff -gt 0) { $res = "+$diff" } else { $res = "$diff" }
  $seat = [string]$r.declarer
  $rec.Seat = $seat
  if ($seat -eq 'N' -or $seat -eq 'S') { $rec.Declarer = [int]$r.ns } else { $rec.Declarer = [int]$r.ew }
  $rec.Contract = '{0} {1}{2}' -f $c.level, $c.strain, $dbl
  $rec.Result = $res
  # ilk atak: Bridgemate biçimi ("SA", "H10") — Magic Contest LeadCard'dan okur
  if ($r.lead -and ([string]$r.lead -match '^[SHDC](A|K|Q|J|10|[2-9])$')) { $rec.Lead = [string]$r.lead }
  return $rec
}

function Now-Date { return [datetime]::Today }
function Now-Time { return ([datetime]'1899-12-30').Add((Get-Date).TimeOfDay) }

$insertSql = 'INSERT INTO ReceivedData ([Section],[Table],[Round],[Board],[PairNS],[PairEW],[Declarer],[NS/EW],[Contract],[Result],[LeadCard],[Remarks],[DateLog],[TimeLog],[Processed],[Erased]) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)'
$selectSql = 'SELECT [Table],[Round],[Board],[PairNS],[PairEW],[Declarer],[NS/EW],[Contract],[Result] FROM ReceivedData WHERE [ID]=?'

# Bir masa/tur/board için dosyadaki bütün satırları siler. Magic Contest sonuçları yeniden okurken (sonuç silinince,
# program yeniden açılınca) o masa/board için ilk bulduğu satırı alıyor; bu yüzden dosyada hep TEK ve GÜNCEL satır kalmalı.
$deleteSql = 'DELETE FROM ReceivedData WHERE [Section]=? AND [Table]=? AND [Round]=? AND [Board]=?'
function Clear-Slot($conn, [int]$table, [int]$round, [int]$board) {
  [void](New-Cmd $conn $deleteSql @([int]$Section, $table, $round, $board)).ExecuteNonQuery()
}
function Slot-Of($conn, [int]$id) {
  $rd = (New-Cmd $conn $selectSql @($id)).ExecuteReader()
  $slot = $null
  if ($rd.Read()) { $slot = @([int]$rd['Table'], [int]$rd['Round'], [int]$rd['Board']) }
  $rd.Close()
  return ,$slot
}

$headers = @{ apikey = $AnonKey; Authorization = "Bearer $AnonKey" }
$uri = $SupabaseUrl + '/rest/v1/results?select=*&tournament_id=eq.' + $TournamentId

# ---------------- Magic Contest → uygulama (board sayfaları) ----------------
# Uygulamadan Magic Contest'e giden kısımdan tamamen ayrı çalışır: burada bir hata olsa da skor yazma sürer.
function Norm-Name([string]$s) {
  $t = $s.ToLowerInvariant().Replace([string][char]0x0131, 'i')
  return ($t -replace '[^\p{L}\p{Nd}]', '')
}
$mcKey = Norm-Name ([IO.Path]::GetFileNameWithoutExtension($BwsPath))
$mcEnabled = $HakemSecret -and -not $HakemSecret.StartsWith('__')
$outboxDirs = @(
  (Join-Path (Split-Path (Split-Path $BwsPath -Parent) -Parent) 'Magic Contest Outbox'),
  (Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'Magic Contest Outbox')
) | Select-Object -Unique
$mcSent = @{}     # dosya → gönderilen tablonun imzası
$mcSeen = @{}     # dosya → son okunan değiştirilme zamanı
$mcWarned = @{}
$mcMatched = $false   # bu turnuvanın sayfası en az bir kez bulundu mu
$mcRemindAt = [datetime]::MinValue
$cp1254 = [Text.Encoding]::GetEncoding(1254)
$rx = [Text.RegularExpressions.RegexOptions]'IgnoreCase, Singleline'
function Meta([string]$html, [string]$name) {
  $m = [regex]::Match($html, '<meta\s+name=' + $name + '\s+content="([^"]*)"', $rx)
  if ($m.Success) { return $m.Groups[1].Value } else { return '' }
}
$mcUri = $SupabaseUrl + '/rest/v1/rpc/td_put_mc_board'
$mcHeaders = @{ apikey = $AnonKey; Authorization = "Bearer $AnonKey" }

function Sync-McPages {
  if (-not $mcEnabled) { return }
  foreach ($dir in $outboxDirs) {
    if (-not (Test-Path $dir)) { continue }
    foreach ($f in Get-ChildItem -Path $dir -Filter 'magiccontest-*.htm' -File -ErrorAction SilentlyContinue) {
      if ($f.Name -notmatch '^magiccontest-\d+\.htm$') { continue }
      $stamp = '{0}|{1}' -f $f.LastWriteTimeUtc.Ticks, $f.Length
      if ($mcSeen[$f.FullName] -eq $stamp) { continue }
      try {
        $html = [IO.File]::ReadAllText($f.FullName, $cp1254)
      } catch { continue } # Magic Contest hâlâ yazıyor olabilir: sonraki turda tekrar denenir
      $date = Meta $html 'ContestDate'
      $name = Meta $html 'ContestName'
      $created = Meta $html 'Created'
      $boardM = [regex]::Match($html, 'size=6>\s*<B>(\d+)</B>', $rx)
      $tableM = [regex]::Match($html, '<center>(.*?)</center>', $rx)
      if (-not $boardM.Success -or -not $tableM.Success) { $mcSeen[$f.FullName] = $stamp; continue }
      if ((Norm-Name ($date + $name)) -ne $mcKey) {
        $mcSeen[$f.FullName] = $stamp
        $w = "$date $name"
        if (-not $mcWarned.ContainsKey($w)) {
          $mcWarned[$w] = $true
          Say ("Outbox'taki sayfalar başka bir turnuvanın ({0} · {1}); bu turnuvanınkiler bekleniyor." -f $date, $name) 'DarkYellow'
        }
        continue
      }
      if (-not $script:mcMatched) {
        $script:mcMatched = $true
        Say "Magic Contest'in sıralama sayfaları bulundu: board değiştirdikçe güncellenip uygulamaya gönderilecek." 'Green'
      }
      $board = [int]$boardM.Groups[1].Value
      $table = $tableM.Groups[1].Value
      $sig = '{0}|{1}' -f $created, $table.GetHashCode()
      if ($mcSent[$f.FullName] -eq $sig) { $mcSeen[$f.FullName] = $stamp; continue }
      $body = @{
        p_id = $TournamentId; p_secret = $HakemSecret; p_board = $board
        p_data = @{ date = $date; name = $name; created = $created; scoring = (Meta $html 'ScoringType'); html = $table }
      } | ConvertTo-Json -Depth 4 -Compress
      try {
        $ok = Invoke-RestMethod -Method Post -Uri $mcUri -Headers $mcHeaders -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 20
      } catch {
        if ($_.Exception.Message -match '404|PGRST202') {
          Say "Magic Contest sonuçları gönderilemiyor: sunucuda 20_mc_sonuclari.sql çalıştırılmamış." 'Red'
          $script:mcEnabled = $false
          return
        }
        throw
      }
      if ($ok -ne $true) {
        Say "Magic Contest sonuçları reddedildi (hakem kodu geçersiz ya da turnuva 7 günden eski). Köprüyü hakem panelinden yeniden indirin." 'Red'
        $script:mcEnabled = $false
        return
      }
      $mcSent[$f.FullName] = $sig
      $mcSeen[$f.FullName] = $stamp
      Say ("Magic Contest → uygulama: Board {0} sonuçları gönderildi ({1})" -f $board, $created) 'DarkCyan'
    }
  }
}

# Sayfalar hiç yoksa hakeme hatırlat (turnuva başında bir kez yapılması yeterli)
function Remind-Mc {
  if (-not $mcEnabled -or $script:mcMatched) { return }
  if (((Get-Date) - $script:mcRemindAt).TotalMinutes -lt 5) { return }
  $script:mcRemindAt = Get-Date
  Say "HATIRLATMA: Magic Contest puanları gelmiyor. Magic Contest'te BİR KEZ şunu yapın: Result menu → Current standing → Create current standing → OK" 'Yellow'
  Say "   (Pencerede 'Do not show this message again' kutusunu işaretleyin.) Sonra hep açık kalır: board değiştirdikçe Magic Contest puanları uygulamaya gelir." 'Yellow'
}
if ($mcEnabled) {
  $found = @($outboxDirs | Where-Object { Test-Path $_ })
  if ($found.Count -gt 0) { Say ("Magic Contest sonuçları izleniyor: {0}" -f $found[0]) 'Green' }
  else { Say "Magic Contest Outbox klasörü henüz yok; Magic Contest'te sıralama yazdırılınca izlenecek." 'DarkYellow' }
  try { Sync-McPages } catch { }
  Remind-Mc
} else {
  Say "Bu köprüde hakem kodu yok: Magic Contest sonuçları uygulamaya gönderilmeyecek (hakem panelinden yeniden indirin)." 'DarkYellow'
}

Say "Her $PollSeconds saniyede bir telefonlardan gelen skorlar kontrol ediliyor. Durdurmak için Ctrl+C." 'Green'
Write-Host ''

while ($true) {
  try {
    # Windows PowerShell 5.1 diziyi tek nesne olarak döndürür: boru hattıyla tek tek aç
    $resp = Invoke-RestMethod -Uri $uri -Headers $headers -TimeoutSec 20
    $rows = @($resp | Where-Object { $null -ne $_ })
    $conn = Open-Bws $BwsPath
    $seen = @{}
    $changed = 0
    foreach ($r in $rows) {
      $key = '{0}-{1}' -f $r.board, $r.ns
      $seen[$key] = $true
      $rec = To-Record $r
      if ($null -eq $rec) {
        if (-not $state.ContainsKey($key) -or $state[$key].sig -ne 'HAKEM') {
          Say ("Masa {0} · Board {1}: HAKEM KARARI (yapay skor). Magic Contest'te bu sonucu elle girin." -f $r.table_no, $r.board) 'Magenta'
          if ($state.ContainsKey($key)) { $state[$key].sig = 'HAKEM' } else { $state[$key] = @{ id = 0; sig = 'HAKEM' } }
          $changed++
        }
        continue
      }
      $sig = '{0}|{1}|{2}|{3}|{4}|{5}|{6}' -f $rec.Table, $rec.Round, $rec.PairEW, $rec.Declarer, $rec.Seat, $rec.Contract, $rec.Result
      if (-not $state.ContainsKey($key)) {
        [void](New-Cmd $conn $insertSql @([int]$Section, $rec.Table, $rec.Round, $rec.Board, $rec.PairNS, $rec.PairEW, $rec.Declarer, $rec.Seat, $rec.Contract, $rec.Result, $rec.Lead, '', (Now-Date), (Now-Time), $false, $false)).ExecuteNonQuery()
        $id = [int](New-Cmd $conn 'SELECT @@IDENTITY' @()).ExecuteScalar()
        $state[$key] = @{ id = $id; sig = $sig }
        if ([string]$r.device_id -eq 'magic-contest') {
          Say ("Masa {0} · Board {1}: Magic Contest'te girilen skor ({2} {3}) uygulamaya geçti" -f $rec.Table, $rec.Board, $rec.Contract, $rec.Result) 'DarkCyan'
        } else {
          Say ("Masa {0} · Board {1}: {2} {3} ({4}) yazıldı" -f $rec.Table, $rec.Board, $rec.Contract, $rec.Result, $rec.Seat) 'Cyan'
        }
        $changed++
      } elseif ($state[$key].sig -ne $sig) {
        # Düzeltme: o masa/board'un eski satırlarını sil, güncel skoru tek satır olarak yaz
        if ($state[$key].sig -ne 'SILINDI') {
          $old = Slot-Of $conn $state[$key].id
          if ($old) { Clear-Slot $conn $old[0] $old[1] $old[2] }
        }
        Clear-Slot $conn $rec.Table $rec.Round $rec.Board
        [void](New-Cmd $conn $insertSql @([int]$Section, $rec.Table, $rec.Round, $rec.Board, $rec.PairNS, $rec.PairEW, $rec.Declarer, $rec.Seat, $rec.Contract, $rec.Result, $rec.Lead, '', (Now-Date), (Now-Time), $false, $false)).ExecuteNonQuery()
        $id = [int](New-Cmd $conn 'SELECT @@IDENTITY' @()).ExecuteScalar()
        $state[$key] = @{ id = $id; sig = $sig }
        if ([string]$r.device_id -eq 'magic-contest') {
          # Düzeltme Magic Contest'ten geldi: Magic Contest'te zaten doğrusu var, silinecek bir şey yok
          Say ("Masa {0} · Board {1}: Magic Contest'teki düzeltme ({2} {3}) uygulamaya geçti" -f $rec.Table, $rec.Board, $rec.Contract, $rec.Result) 'DarkCyan'
        } else {
          Say ("Masa {0} · Board {1}: DÜZELTİLDİ → {2} {3}" -f $rec.Table, $rec.Board, $rec.Contract, $rec.Result) 'Yellow'
          Say ("   Magic Contest'te Round {0}, Masa {1}, Board {2} sonucunu silin; doğrusu kendiliğinden gelir." -f $rec.Round, $rec.Table, $rec.Board) 'Magenta'
        }
        $changed++
      }
    }
    # Telefonda/hakem panelinde silinen skorlar
    foreach ($key in @($state.Keys)) {
      if (-not $seen.ContainsKey($key) -and $state[$key].sig -ne 'SILINDI') {
        $old = Slot-Of $conn $state[$key].id
        if ($old) { Clear-Slot $conn $old[0] $old[1] $old[2] }
        $state[$key].sig = 'SILINDI'
        Say "Board $key skoru silindi" 'Yellow'
        Say '   Magic Contest''te de o sonucu silin.' 'Magenta'
        $changed++
      }
    }
    $conn.Close()
    if ($changed -gt 0) { Save-State }
  } catch {
    if ($conn) { try { $conn.Close() } catch { } }
    Say ("Hata: {0} (tekrar denenecek)" -f $_.Exception.Message) 'Red'
  }
  try { Sync-McPages } catch { Say ("Magic Contest sayfaları: {0} (tekrar denenecek)" -f $_.Exception.Message) 'Red' }
  Remind-Mc
  Start-Sleep -Seconds $PollSeconds
}

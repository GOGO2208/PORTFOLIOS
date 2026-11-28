#!/usr/bin/env perl
# Controlla che ogni strumento di elenco.tsv abbia un prezzo: segnala quelli non trovati da più di un giorno (ricordati in assenze.tsv,
# così una sola sera saltata dalla fonte non manda email) e quelli fermi da più di 6 giorni (weekend, festività di Borsa e ritardo di un giorno dei BTP).
# Exit 1 se c'è qualcosa (il job fallisce e GitHub manda l'email).
# Uso: OGGI=AAAA-MM-GG [ORA=secondi epoch] controlla.pl elenco.tsv giornalieri.csv mancanti.txt assenze.tsv
use strict; use warnings; use Time::Local;
my ($elenco, $csv, $manca, $assenze) = @ARGV;
die "assenze.tsv non indicato\n" if !$assenze;
my $oggi = $ENV{OGGI} or die "OGGI non impostato\n";
my $ora = $ENV{ORA} || time;
sub giorno { my ($a, $m, $g) = split /-/, shift; return timegm(0, 0, 12, $g, $m - 1, $a) / 86400 }
my %ultima;
open my $c, '<', $csv or die "$csv: $!\n";
while (<$c>) { chomp; my (undef, $df, $cod) = split /;/; next if !$cod || $cod eq 'codice';
  $ultima{$cod} = $df if !$ultima{$cod} || $df gt $ultima{$cod} }
my %stasera;
if (open my $m, '<', $manca) { while (<$m>) { chomp; $stasera{$_} = 1 if length } }
my %dal;  # strumento → primo momento (epoch) in cui non è stato trovato; chi è tornato viene dimenticato
if (open my $f, '<', $assenze) { while (<$f>) { chomp; my ($cod, $t) = split /\t/; $dal{$cod} = $t if $cod } }
%dal = map { $_ => $dal{$_} // $ora } keys %stasera;
open my $w, '>', $assenze or die "$assenze: $!\n"; print $w "$_\t$dal{$_}\n" for sort keys %dal; close $w;
my @problemi;
open my $e, '<', $elenco or die "$elenco: $!\n";
while (<$e>) { chomp; my ($cod) = split /\t/; next if !$cod || $cod eq 'codice';
  if ($stasera{$cod} && $ora - $dal{$cod} >= 24 * 3600) { push @problemi, "$cod non trovato da piu di un giorno" }
  if (!$ultima{$cod}) { push @problemi, "$cod senza nessun prezzo" }
  elsif (giorno($oggi) - giorno($ultima{$cod}) > 6) { push @problemi, "$cod fermo al $ultima{$cod}" } }
if (@problemi) { print "::error::Prezzi da controllare: $_\n" for @problemi; exit 1 }
print "tutti i prezzi ok\n";

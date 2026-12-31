#!/usr/bin/env bash
# Usage: tool/build.sh <cay|coffee|basket> <play|appstore|amazon|huawei|samsung> [flutter args]
set -euo pipefail
cd "$(dirname "$0")/.."
game=${1:?game}; market=${2:?market}; shift 2
case $game in
  cay) name="Çay Ocağı" ;;
  coffee) name="Coffee Cart" ;;
  basket) name="Basket Bistro" ;;
  *) echo "unknown game: $game" >&2; exit 1 ;;
esac
case $market in
  appstore)
    printf 'GAME_ID=%s\nGAME_NAME=%s\nGAME_ICON=AppIcon-%s\n' "$game" "$name" "$game" > ios/Flutter/Game.xcconfig
    flutter build ipa -t "lib/main_$game.dart" "$@" ;;
  play)
    flutter build appbundle --flavor "$game" -t "lib/main_$game.dart" "$@" ;;
  amazon|huawei|samsung)
    flutter build apk --flavor "$game" -t "lib/main_$game.dart" --dart-define=MARKET="$market" "$@" ;;
  *) echo "unknown market: $market" >&2; exit 1 ;;
esac

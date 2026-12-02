import type { TranslationKey } from './es';

export const en: Record<TranslationKey, string> = {
  'common.cancel': 'Cancel',
  'common.confirm': 'Confirm',
  'common.accept': 'OK',

  'divisions.tier1': '3rd Division',
  'divisions.name1': 'Mud League',
  'divisions.tier2': '2nd Division',
  'divisions.name2': 'Cement Cup',
  'divisions.tier3': '1st Division',
  'divisions.name3': 'Silver Superleague',
  'divisions.tier4': 'Elite Division',
  'divisions.name4': 'Continental Olympus',
  'divisions.infiniteTier': 'Infinite Elite S{season}',

  'settings.badge': 'Arcade Configuration',
  'settings.title': 'SYSTEM SETTINGS',
  'settings.closeAria': 'Close settings',
  'settings.profile.title': 'Manager Profile',
  'settings.profile.loading': 'Loading profile...',
  'settings.profile.loadError': 'Could not load local profile.',
  'settings.profile.saved': 'Profile saved',
  'settings.profile.saveError': 'Error saving profile.',
  'settings.profile.googleLinkError': 'Could not link with Google.',
  'settings.profile.nicknameLabel': 'Manager nickname',
  'settings.profile.nicknamePlaceholder': 'Guest_Manager',
  'settings.profile.countryLabel': 'Country (flag & ISO)',
  'settings.profile.nicknameValidation':
    'Nickname must be at least {min} characters (max {max}).',
  'settings.profile.saving': 'Saving...',
  'settings.profile.saveButton': 'Save Profile',
  'settings.profile.accountId': 'Account ID',
  'settings.profile.guestId': 'Guest ID',
  'settings.profile.copyGuestIdAria': 'Copy guest ID',
  'settings.profile.copied': 'Copied',
  'settings.profile.copy': 'Copy',
  'settings.profile.googleLinked': 'Account linked with Google',
  'settings.profile.googleLinking': 'Connecting to Google...',
  'settings.profile.googleLink': 'Link with Google',
  'settings.profile.googleUnavailableHint':
    'Available once the account is configured with Supabase keys.',
  'settings.profile.googleGuestHint':
    'Guest session active: link Google to make your account permanent and keep your runs.',
  'settings.language.title': 'Language',
  'settings.language.subtitle': 'Interface, numbers, and dates language',
  'settings.language.es': 'Español',
  'settings.language.en': 'English',
  'settings.language.selectorAria': 'Language selector',
  'settings.audio.musicTitle': 'Music',
  'settings.audio.musicSubtitle': 'Generative soundtrack for rivals and menu',
  'settings.audio.musicVolumeAria': 'Music volume',
  'settings.audio.sfxTitle': 'Sound Effects',
  'settings.audio.sfxSubtitle': 'Stadium, ball, and whistle sound effects',
  'settings.audio.sfxVolumeAria': 'Sound effects volume',
  'settings.audio.on': 'ON',
  'settings.audio.off': 'MUTED',
  'settings.engine.title': 'RogueFut Procedural Engine v1.0',
  'settings.engine.description':
    'Universe with over {count} procedural footballer combinations, {prefixes} club prefixes, and deterministic Mulberry32 generation.',
  'settings.abandon.title': 'Abandon Active Run',
  'settings.abandon.description':
    'Ends the current run and clears its saved progress. You will be able to start a new career.',
  'settings.abandon.cta': 'Abandon Run',
  'settings.abandon.confirmPrompt':
    'Abandon the current match run? You will lose your run progress.',
  'settings.reset.title': 'Reset Local Data',
  'settings.reset.description':
    'Clears the saved active run, Hall of Fame, and daily challenge record in this browser.',
  'settings.reset.cta': 'Delete Saved Data',
  'settings.reset.confirmPrompt': 'Are you sure? This action cannot be undone.',
  'settings.reset.confirmCta': 'Yes, delete all',
  'settings.testsConsoleAria': 'Unit Tests Console',
  'settings.tutorial.title': 'Guided Tutorial',
  'settings.tutorial.description':
    'Replay the full tutorial or revisit any specific screen whenever you like.',
  'settings.tutorial.cta': 'View tutorial',
  'settings.tutorial.choosePrompt': 'Choose what to review:',
  'settings.tutorial.full': 'Full tutorial (all screens)',
  'settings.tutorial.section.menu': 'Main Menu',
  'settings.tutorial.section.prematch': 'Pre-Match',
  'settings.tutorial.section.match': 'Match',
  'settings.tutorial.section.shop': 'Manager Shop',
  'settings.tutorial.section.talents': 'Talents (equip, sell, order)',
  'settings.tutorial.section.album': 'Manager Album',
  'settings.tutorial.section.rankings': 'Leaderboards',
  'settings.tutorial.section.daily': 'Daily Challenge',
  'settings.tutorial.section.settings': 'Settings',
  'settings.tutorial.queued': 'Ready! It will launch as soon as you enter that screen.',

  'menu.asideLeftAria': 'Career and collection summary',
  'menu.asideRightAria': 'Daily leaderboard and card fan',
  'menu.career.title': 'Your Career',
  'menu.career.newSeason': 'New season',
  'menu.career.matchLabel': 'Match {current}/{total}',
  'menu.career.vsRival': 'vs {rival}',
  'menu.career.progressAria':
    'Division progress: match {current} of {total}',
  'menu.career.matchWon': 'Match {match}: Won',
  'menu.career.matchCurrent': 'Match {match}: Current',
  'menu.career.matchPending': 'Match {match}: Pending',
  'menu.career.suddenDeath': 'Sudden death',
  'menu.career.coinsAmount': '{amount} COINS',
  'menu.career.equippedPerks': 'Equipped talents',
  'menu.career.noPerks': 'No talents equipped yet.',
  'menu.career.welcome':
    'Welcome, Gaffer! Build your starting XI of cards, chain tactics and talents, and conquer all {divisions} divisions to reach the Continental Olympus.',
  'menu.career.summaryStrip':
    '{divisions} divisions · {cards} cards · Infinite Mode',
  'menu.collection.title': 'Manager Collection',
  'menu.collection.progressAria': 'Discovered talents progress',
  'menu.collection.talentsInAlbum': 'Talents in Album',
  'menu.collection.viewAlbum': 'View Album',
  'menu.header.badge': 'Football Roguelike Deckbuilder',
  'menu.header.subtitle': '11 VS 11 · PROCEDURAL UNIVERSE · ARCADE',
  'menu.obsoleteRun.newCareer': 'Start new career',
  'menu.obsoleteRun.dismiss': 'Dismiss',
  'menu.continue.title': 'CONTINUE RUN',
  'menu.continue.fallbackSubtitle': 'Saved run in progress',
  'menu.continue.badge': 'IN PROGRESS',
  'menu.continue.restart': 'Start Over / New Game',
  'menu.newRun.title': 'NEW CAREER',
  'menu.newRun.subtitle': 'Start from 3rd Division (Mud League)',
  'menu.daily.title': 'DAILY CHALLENGE',
  'menu.daily.attemptBadge': '1 attempt/day',
  'menu.daily.playCta': 'PLAY',
  'menu.daily.doneCta': 'DONE',
  'menu.daily.nextIn': 'Next:',
  'menu.daily.localSuffix': 'local',
  'menu.rankings.title': '🏆 LEADERBOARDS',
  'menu.rankings.subtitle': 'Daily Challenge · Global · National',
  'menu.footer.album': 'Album',
  'menu.footer.profile': 'Profile',
  'menu.footer.audioOn': 'Audio ON',
  'menu.footer.audioOff': 'Audio OFF',
  'menu.footer.settings': 'Settings',
  'menu.dailyTop.title': 'Daily Challenge Top',
  'menu.dailyTop.youBadge': '(You)',
  'menu.dailyTop.stats': '{wins}W · {div}',
  'menu.dailyTop.viewProfileAria': "View {name}'s profile",
  'menu.dailyTop.empty': "No scores recorded for today's challenge yet.",
  'menu.dailyTop.viewAll': 'View leaderboard',
  'menu.restartModal.title':
    'Are you sure you want to restart your current career?',
  'menu.restartModal.description':
    'Your saved run in progress will be erased and you will start a new career from 3rd Division.',

  'tutorial.dialogAria': 'Guided tutorial',
  'tutorial.progressAria': 'Step {current} of {total}',
  'tutorial.back': 'Back',
  'tutorial.next': 'Next',
  'tutorial.finish': 'Finish',
  'tutorial.skip': 'Skip tutorial',
  'tutorial.welcome.badge': 'Welcome, Gaffer!',
  'tutorial.welcome.title': 'Want to take the guided tutorial?',
  'tutorial.welcome.body':
    "In under a minute we'll show you starting formations, how to build plays on the pitch, and how to shop at the Manager's Store.",
  'tutorial.welcome.accept': 'Yes, show me',
  'tutorial.welcome.skip': 'Skip, I already know',
  'tutorial.prematch.formation.title': 'Starting Formation',
  'tutorial.prematch.formation.body':
    'Pick your shape in D1-M1: it defines your real Starting XI (GK, DEF, MID, FWD) and stays locked for the whole career.',
  'tutorial.prematch.rival.title': 'Rival & Target',
  'tutorial.prematch.rival.body':
    'Check the Rival Bar (defense to beat each chance) and the rival goals you need to outscore to win.',
  'tutorial.prematch.play.title': 'Play Match!',
  'tutorial.prematch.play.body':
    'Once your formation is ready, press here to step onto the pitch and kick off the match.',
  'tutorial.match.squad.title': 'Your Squad',
  'tutorial.match.squad.body':
    'Pick 2 to 5 cards to build a play. Each card becomes exhausted after you play it in the match.',
  'tutorial.match.playzone.title': 'Play Zone & Order',
  'tutorial.match.playzone.body':
    'Order matters: Build-up → Passes → Finisher (last card). Open "Combos" to see bonus synergies.',
  'tutorial.match.rivalbar.title': 'Live Rival Bar',
  'tutorial.match.rivalbar.body':
    'Compare your estimated Danger against Rival Defense: red is Miss, amber is Post (50%), and green is a sure Goal.',
  'tutorial.match.shoot.title': 'Shoot & Super-Subs',
  'tutorial.match.shoot.body':
    'Press "Shoot on Goal!" to resolve the chance. Activate a Super-Sub before shooting for a decisive boost.',
  'tutorial.shop.offers.title': 'Coins & Offers',
  'tutorial.shop.offers.body':
    'Spend coins to sign cards that upgrade your Starting XI, or open Packs to choose 1 of 3 players.',
  'tutorial.shop.talents.title': 'Talents',
  'tutorial.shop.talents.body':
    'Passives that multiply your Danger. They trigger left to right—reorder them to maximize your combos.',
  'tutorial.shop.training.title': 'Training & Super-Subs',
  'tutorial.shop.training.body':
    'Raise Quality (+5 QLT) on key cards or restock spent Super-Subs before the next clash.',
  'tutorial.shop.next.title': 'Next Match',
  'tutorial.shop.next.body':
    'Once your shopping is done, press here to advance to the next match in your division.',

  'tutorial.menu.career.title': 'Career Mode',
  'tutorial.menu.career.body':
    'Start in 3rd Division and conquer all 4 tiers to reach Olympus. Your progress saves automatically after every match.',
  'tutorial.menu.daily.title': 'Daily Challenge',
  'tutorial.menu.daily.body':
    'A unique match every UTC day with a special mutator and global board. You only get one shot per day, Gaffer!',
  'tutorial.menu.footer.title': 'Your Trophy Room',
  'tutorial.menu.footer.body':
    'Browse your Card & Talent Album, check your Profile, or tweak audio settings. Everything is one tap away down here.',

  'tutorial.talents.equip.title': 'Equip Talents',
  'tutorial.talents.equip.body':
    'Talents are passives that multiply your Danger on every play. You can equip up to 3 (or more) from the Manager Shop.',
  'tutorial.talents.order.title': 'Trigger Order',
  'tutorial.talents.order.body':
    'They trigger left to right when you shoot. Tap a Talent or drag it to reorder and squeeze out bigger combos.',
  'tutorial.talents.sell.title': 'Inspect & Sell',
  'tutorial.talents.sell.body':
    'Tap any equipped Talent to inspect its live bonus or sell it for extra coins. Spend them to sign a stronger one!',

  'tutorial.album.progress.title': 'Permanent Collection',
  'tutorial.album.progress.body':
    'Every Talent you discover across runs is saved forever in your Album. Can you sign them all?',
  'tutorial.album.tabs.title': 'Talents, Editions & Systems',
  'tutorial.album.tabs.body':
    'Browse all Talents with rarity filters, the 5 card editions, and all 4 tactical formations.',

  'tutorial.rankings.tabs.title': 'Official Leaderboards',
  'tutorial.rankings.tabs.body':
    "Compete in today's Daily Challenge or in the all-time Global and National boards. Tap any manager to view their profile!",
  'tutorial.rankings.footer.title': 'Your Standing',
  'tutorial.rankings.footer.body':
    'See your current rank and personal best on the active board right here. Beat your records to climb higher!',

  'tutorial.daily.mutator.title': 'Daily Mutator',
  'tutorial.daily.mutator.body':
    'Each day brings a special rule that shakes up match strategy. Every manager plays on the exact same seed.',
  'tutorial.daily.rules.title': 'One Attempt per UTC Day',
  'tutorial.daily.rules.body':
    'You get just one attempt per UTC day (resets at midnight UTC). Keep your daily streak alive to show off on your profile!',
  'tutorial.daily.start.title': "Chase Today's Score!",
  'tutorial.daily.start.body':
    'Your run is verified and posted to the Daily Top when finished. Hit this button whenever you are ready to kick off.',

  'tutorial.settings.profile.title': 'Your Manager License',
  'tutorial.settings.profile.body':
    'Customize your nickname and flag for the leaderboards. You can also link your Google account when available.',
  'tutorial.settings.controls.title': 'Language, Audio & Tutorials',
  'tutorial.settings.controls.body':
    'Switch between Spanish and English, adjust volume, or replay any tutorial down here whenever you like.',
};

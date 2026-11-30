// Opening the story screens (the game, the models, the fleet) natively, from the landing, About and the game menu.

import 'package:flutter/material.dart';

import 'fleet_screen.dart';
import 'game_story.dart';
import 'kit.dart';
import 'models_story.dart';

export 'kit.dart' show StoryPage;

/// Opens a story screen. Switching between them from the bar replaces the one open, so Back goes to where they came from.
void openStory(BuildContext context, StoryPage page, {VoidCallback? onPlay, VoidCallback? onLearn, bool replace = false}) {
  late final StoryHost host;
  host = StoryHost(
    onPlay: onPlay == null
        ? null
        : () {
            Navigator.of(context).popUntil((r) => r.isFirst || r.settings.name != 'story');
            onPlay();
          },
    onLearn: onLearn == null
        ? null
        : () {
            Navigator.of(context).popUntil((r) => r.isFirst || r.settings.name != 'story');
            onLearn();
          },
    open: (ctx, p) => _push(ctx, p, host, replace: true),
  );
  _push(context, page, host, replace: replace);
}

void _push(BuildContext context, StoryPage page, StoryHost host, {required bool replace}) {
  final route = PageRouteBuilder<void>(
    settings: const RouteSettings(name: 'story'),
    transitionDuration: const Duration(milliseconds: 320),
    pageBuilder: (_, _, _) => switch (page) {
      StoryPage.game => GameStoryScreen(host: host),
      StoryPage.models => ModelsStoryScreen(host: host),
      StoryPage.fleet => FleetScreen(host: host),
    },
    transitionsBuilder: (_, a, _, child) => FadeTransition(
      opacity: CurvedAnimation(parent: a, curve: Curves.easeOut),
      child: SlideTransition(position: Tween(begin: const Offset(0, 0.03), end: Offset.zero).animate(CurvedAnimation(parent: a, curve: Curves.easeOutCubic)), child: child),
    ),
  );
  if (replace) {
    Navigator.of(context).pushReplacement(route);
  } else {
    Navigator.of(context).push(route);
  }
}

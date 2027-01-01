/**
 * Pokemon Showdown Battle Animations
 *
 * There are the specific resource files and scripts for misc animations
 *
 * Licensing note: PS's client has complicated licensing:
 * - The client as a whole is AGPLv3
 * - The battle replay/animation engine (battle-*.ts) by itself is MIT
 *
 * @author Guangcong Luo <guangcongluo@gmail.com>
 * @license MIT
 */

import type {Battle, Pokemon, Side, WeatherState} from './battle';
import type {BattleSceneStub} from './battle-scene-stub';
import {BattleMoveAnims} from './battle-animations-moves';
import {BattleLog} from './battle-log';
import {BattleBGM, BattleSound} from './battle-sound';

/*

Most of this file is: CC0 (public domain)
  <http://creativecommons.org/publicdomain/zero/1.0/>

This license DOES extend to all images in the fx/ folder, with the exception of icicle.png, lightning.png, and bone.png.

icicle.png and lightning.png by Clint Bellanger are triple-licensed GPLv2/GPLv3/CC-BY-SA-3.0.
  <http://opengameart.org/content/icicle-spell>
  <http://opengameart.org/content/lightning-shock-spell>

rocks.png, rock1.png, rock2.png by PO user "Gilad" is licensed GPLv3.

This license DOES NOT extend to any images in the sprites/ folder.

This license DOES NOT extend to any other files in this repository.

*/

// Cropped back sprites must meet the foreground edge in every battle slot.
function isBottomAlignedBackSprite(url: string) {
	return /\/gen5-back(?:-shiny)?\/(?:alakazam-alt|alakazam-mega-alt|sharpedo-megay|tentacruel-alt|wishiwashi-seviischooling|wishiwashi-sevii-schooling)\.png(?:\?|$)/.test(
		url
	);
}

export class BattleScene implements BattleSceneStub {
	battle: Battle;
	animating = true;
	acceleration = 1;

	/** Note: Not the actual generation of the battle, but the gen of the sprites/background */
	gen = 7;
	mod = '';
	/** 1 = singles, 2 = doubles, 3 = triples */
	activeCount = 1;

	numericId = 0;
	$frame: JQuery;
	$battle: JQuery = null!;
	$options: JQuery = null!;
	log: BattleLog;
	$terrain: JQuery = null!;
	$aura: JQuery = null!;
	$weather: JQuery = null!;
	$bgEffect: JQuery = null!;
	$bg: JQuery = null!;
	$sprite: JQuery = null!;
	$sprites: [JQuery, JQuery] = [null!, null!];
	$spritesFront: [JQuery, JQuery] = [null!, null!];
	$stat: JQuery = null!;
	$fx: JQuery = null!;
	$leftbar: JQuery = null!;
	$rightbar: JQuery = null!;
	$turn: JQuery = null!;
	$messagebar: JQuery = null!;
	$delay: JQuery = null!;
	$hiddenMessage: JQuery = null!;
	$tooltips: JQuery = null!;
	tooltips: BattleTooltips;

	sideConditions: [{[id: string]: Sprite[]}, {[id: string]: Sprite[]}] = [{}, {}];

	preloadDone = 0;
	preloadNeeded = 0;
	bgm: BattleBGM | null = null;
	backdropImage: string = '';
	bgmNum = 0;
	preloadCache: {[url: string]: HTMLImageElement} = {};

	messagebarOpen = false;
	messagebarExpanded = false;
	messagebarBanners: string[] = [];
	customControls = false;
	interruptionCount = 1;
	curWeather = '';
	curTerrain = '';
	terrainAnimationToken = 0;

	// Animation state
	////////////////////////////////////

	timeOffset = 0;
	pokemonTimeOffset = 0;
	minDelay = 0;
	/** jQuery objects that need to finish animating */
	activeAnimations = $();

	constructor(battle: Battle, $frame: JQuery, $logFrame: JQuery) {
		this.battle = battle;

		$frame.addClass('battle');
		this.$frame = $frame;
		this.log = new BattleLog($logFrame[0] as HTMLDivElement, this);
		this.log.battleParser!.pokemonName = (pokemonId: string) => {
			if (!pokemonId) return '';
			if (battle.ignoreNicks || battle.ignoreOpponent) {
				const pokemon = battle.getPokemon(pokemonId);
				if (pokemon) return pokemon.speciesForme;
			}
			if (!pokemonId.startsWith('p')) return '???pokemon:' + pokemonId + '???';
			if (pokemonId.charAt(3) === ':') return pokemonId.slice(4).trim();
			else if (pokemonId.charAt(2) === ':') return pokemonId.slice(3).trim();
			return '???pokemon:' + pokemonId + '???';
		};

		let numericId = 0;
		if (battle.id) {
			numericId = parseInt(battle.id.slice(battle.id.lastIndexOf('-') + 1), 10);
			if (this.battle.id.includes('digimon')) this.mod = 'digimon';
		}
		if (!numericId) {
			numericId = Math.floor(Math.random() * 1000000);
		}
		this.numericId = numericId;
		this.tooltips = new BattleTooltips(battle);
		this.tooltips.listen($frame[0]);

		this.preloadEffects();
		// reset() is called during battle initialization, so it doesn't need to be called here
	}

	reset() {
		this.updateGen();

		// Log frame
		/////////////

		if (this.$options) {
			this.log.reset();
		} else {
			this.$options = $('<div class="battle-options"></div>');
			$(this.log.elem).prepend(this.$options);
		}

		// Battle frame
		///////////////

		this.$frame.empty();
		this.$battle = $('<div class="innerbattle"></div>');
		this.$frame.append(this.$battle);

		this.$bg = $('<div class="backdrop" style="background-image:url(' + Dex.resourcePrefix + this.backdropImage + ');display:block;opacity:0.8"></div>');
		this.$terrain = $('<div class="weather"></div>');
		this.$aura = $('<div class="battle-aura" aria-hidden="true"></div>');
		this.$weather = $('<div class="weather"></div>');
		this.$bgEffect = $('<div></div>');
		this.$sprite = $('<div></div>');

		this.$sprites = [$('<div></div>'), $('<div></div>')];
		this.$spritesFront = [$('<div></div>'), $('<div></div>')];

		this.$sprite.append(this.$sprites[1]);
		this.$sprite.append(this.$spritesFront[1]);
		this.$sprite.append(this.$spritesFront[0]);
		this.$sprite.append(this.$sprites[0]);

		this.$stat = $('<div role="complementary" aria-label="Active Pokemon"></div>');
		this.$fx = $('<div></div>');
		this.$leftbar = $('<div class="leftbar" role="complementary" aria-label="Your Team"></div>');
		this.$rightbar = $('<div class="rightbar" role="complementary" aria-label="Opponent\'s Team"></div>');
		this.$turn = $('<div></div>');
		this.$messagebar = $('<div class="messagebar message"></div>');
		this.$messagebar.on('click', '.messagebar-toggle', event => {
			const expanded = !this.$messagebar.hasClass('expanded');
			this.messagebarExpanded = expanded;
			this.$messagebar.toggleClass('expanded', expanded);
			$(event.currentTarget).attr('aria-expanded', String(expanded)).text(expanded ? 'Compact' : 'Expand');
		});
		this.$messagebar.on('click', '.messagebar-latest', () => {
			const content = this.$messagebar.find('.messagebar-content')[0];
			if (content) content.scrollTop = content.scrollHeight;
		});
		this.$delay = $('<div></div>');
		this.$hiddenMessage = $('<div class="message" style="position:absolute;display:block;visibility:hidden"></div>');
		this.$tooltips = $('<div class="tooltips"></div>');

		this.$battle.append(this.$bg);
		this.$battle.append(this.$terrain);
		this.$battle.append(this.$aura);
		this.$battle.append(this.$weather);
		this.$battle.append(this.$bgEffect);
		this.$battle.append(this.$sprite);
		this.$battle.append(this.$stat);
		this.$battle.append(this.$fx);
		this.$battle.append(this.$leftbar);
		this.$battle.append(this.$rightbar);
		this.$battle.append(this.$turn);
		this.$battle.append(this.$messagebar);
		this.$battle.append(this.$delay);
		this.$battle.append(this.$hiddenMessage);
		this.$battle.append(this.$tooltips);

		if (!this.animating) {
			this.$battle.append('<div class="seeking"><strong>seeking...</strong></div>');
		}

		this.messagebarOpen = false;
		this.messagebarBanners = [];
		this.timeOffset = 0;
		this.pokemonTimeOffset = 0;
		this.curTerrain = '';
		this.curWeather = '';

		this.log.battleParser!.perspective = this.battle.mySide.sideid;

		this.resetSides(true);
	}

	animationOff() {
		this.$battle.append('<div class="seeking"><strong>seeking...</strong></div>');
		this.$frame.find('div.playbutton').remove();
		this.stopAnimation();

		this.animating = false;
		this.$messagebar.empty().css({
			opacity: 0,
			height: 0,
		});
	}
	stopAnimation() {
		this.interruptionCount++;
		this.$battle.find(':animated').finish();
		this.$fx.empty();
	}
	animationOn() {
		if (this.animating) return;
		$.fx.off = false;
		this.animating = true;
		this.$battle.find('.seeking').remove();
		this.updateSidebars();
		for (const side of this.battle.sides) {
			for (const pokemon of side.pokemon) {
				pokemon.sprite.reset(pokemon);
			}
		}
		this.updateWeather(true);
		this.resetTurn();
		this.resetSideConditions();
	}
	pause() {
		this.stopAnimation();
		this.updateBgm();
		if (!this.battle.started) {
			this.$frame.append('<div class="playbutton"><button name="play" class="button"><i class="fa fa-play"></i> Play</button><br /><br /><button name="play-muted" class="startsoundchooser button" style="font-size:10pt">Play (sound off)</button></div>');
			this.$frame.find('div.playbutton button[name=play-muted]').click(() => {
				this.setMute(true);
				this.battle.play();
			});
		}
		this.$frame.find('div.playbutton button[name=play]').click(() => this.battle.play());
	}
	resume() {
		this.$frame.find('div.playbutton').remove();
		this.updateBgm();
	}
	setMute(muted: boolean) {
		BattleSound.setMute(muted);
	}
	wait(time: number) {
		if (!this.animating) return;
		this.timeOffset += time;
	}

	// Sprite handling
	/////////////////////////////////////////////////////////////////////

	addSprite(sprite: PokemonSprite) {
		if (sprite.$el) this.$sprites[+sprite.isFrontSprite].append(sprite.$el);
	}
	showEffect(
		effect: string | SpriteData, start: ScenePos, end: ScenePos,
		transition: string, after?: string, additionalCss?: JQuery.PlainObject
	) {
		if (typeof effect === 'string') effect = BattleEffects[effect] as SpriteData;
		if (!start.time) start.time = 0;
		if (!end.time) end.time = start.time + 500;
		start.time += this.timeOffset;
		end.time += this.timeOffset;
		if (!end.scale && end.scale !== 0 && start.scale) end.scale = start.scale;
		if (!end.xscale && end.xscale !== 0 && start.xscale) end.xscale = start.xscale;
		if (!end.yscale && end.yscale !== 0 && start.yscale) end.yscale = start.yscale;
		end = {...start, ...end};

		let startpos = this.pos(start, effect);
		let endpos = this.posT(end, effect, transition, start);

		let $effect = $('<img src="' + effect.url + '" style="display:block;position:absolute" />');
		this.$fx.append($effect);
		if (additionalCss) $effect.css(additionalCss);
		$effect = this.$fx.children().last();

		if (start.time) {
			$effect.css({...startpos, opacity: 0});
			$effect.delay(start.time).animate({
				opacity: startpos.opacity,
			}, 1);
		} else {
			$effect.css(startpos);
		}
		$effect.animate(endpos, end.time! - start.time);
		if (after === 'fade') {
			$effect.animate({
				opacity: 0,
			}, 100);
		}
		if (after === 'explode') {
			if (end.scale) end.scale *= 3;
			if (end.xscale) end.xscale *= 3;
			if (end.yscale) end.yscale *= 3;
			end.opacity = 0;
			let endendpos = this.pos(end, effect);
			$effect.animate(endendpos, 200);
		}
		this.waitFor($effect);
	}
	backgroundEffect(bg: string, duration: number, opacity = 1, delay = 0) {
		let $effect = $('<div class="background"></div>');
		$effect.css({
			background: bg,
			display: 'block',
			opacity: 0,
		});
		this.$bgEffect.append($effect);
		$effect.delay(delay).animate({
			opacity,
		}, 250).delay(duration - 250);
		$effect.animate({
			opacity: 0,
		}, 250);
	}

	/**
	 * Converts a PS location (x, y, z, scale, xscale, yscale, opacity)
	 * to a jQuery position (top, left, width, height, opacity) suitable
	 * for passing into `jQuery#css` or `jQuery#animate`.
	 * The display property is passed through if it exists.
	 */
	pos(loc: ScenePos, obj: SpriteData) {
		loc = {
			x: 0,
			y: 0,
			z: 0,
			scale: 1,
			opacity: 1,
			...loc,
		};
		if (!loc.xscale && loc.xscale !== 0) loc.xscale = loc.scale;
		if (!loc.yscale && loc.yscale !== 0) loc.yscale = loc.scale;

		let left = 210;
		let top = 245;
		let scale = (obj.gen === 5
			? 2.0 - ((loc.z!) / 200)
			: 1.5 - 0.5 * ((loc.z!) / 200));
		if (scale < .1) scale = .1;
		// Cropped custom backs need less magnification than full-body BW sprites.
		const bottomAlignedBack = isBottomAlignedBackSprite(obj.url || "");
		// Reduce battle back views without changing scene motion, effects or preview artwork.
		const backScale = obj.isFrontSprite === false ? 0.85 : 1;
		const spriteScale = scale * backScale * (bottomAlignedBack ? 0.75 : 1);

		left += (410 - 190) * ((loc.z!) / 200);
		top += (135 - 245) * ((loc.z!) / 200);
		left += Math.floor(loc.x! * scale);
		top -= Math.floor(loc.y! * scale /* - loc.x * scale / 4 */);
		let width = Math.floor(obj.w * spriteScale * loc.xscale!);
		let height = Math.floor(obj.h * spriteScale * loc.yscale!);
		let hoffset = Math.floor((obj.h - (obj.y || 0) * 2) * spriteScale * loc.yscale!);
		left -= Math.floor(width / 2);
		top -= Math.floor(hoffset / 2);
		// This cropped back view ends at the foreground edge of the battle window.
		// Retain vertical animation motion while keeping its resting pose bottom-aligned.
		if (bottomAlignedBack) {
			top = 360 - height - Math.floor(loc.y! * scale);
		}

		let pos: JQuery.PlainObject = {
			left,
			top,
			width,
			height,
			opacity: loc.opacity,
		};
		if (loc.display) pos.display = loc.display;
		return pos;
	}
	/**
	 * Converts a PS location to a jQuery transition map (see `pos`)
	 * suitable for passing into `jQuery#animate`.
	 * oldLoc is required for ballistic (jumping) animations.
	 */
	posT(loc: ScenePos, obj: SpriteData, transition?: string, oldLoc?: ScenePos): JQuery.PlainObject {
		const pos = this.pos(loc, obj);
		const oldPos = (oldLoc ? this.pos(oldLoc, obj) : null);
		let transitionMap = {
			left: 'linear',
			top: 'linear',
			width: 'linear',
			height: 'linear',
			opacity: 'linear',
		};
		if (transition === 'ballistic') {
			transitionMap.top = (pos.top < oldPos!.top ? 'ballisticUp' : 'ballisticDown');
		}
		if (transition === 'ballisticUnder') {
			transitionMap.top = (pos.top < oldPos!.top ? 'ballisticDown' : 'ballisticUp');
		}
		if (transition === 'ballistic2') {
			transitionMap.top = (pos.top < oldPos!.top ? 'quadUp' : 'quadDown');
		}
		if (transition === 'ballistic2Back') {
			// This _should_ be the same as ballistic2.
			// Unfortunately, oldLoc is the original loc, rather than the
			// previous loc, so when you're "going back", loc === oldLoc, and
			// the direction has to instead be inferred from the destination.
			transitionMap.top = (loc.z! > 0 ? 'quadUp' : 'quadDown');
		}
		if (transition === 'ballistic2Under') {
			transitionMap.top = (pos.top < oldPos!.top ? 'quadDown' : 'quadUp');
		}
		if (transition === 'swing') {
			transitionMap.left = 'swing';
			transitionMap.top = 'swing';
			transitionMap.width = 'swing';
			transitionMap.height = 'swing';
		}
		if (transition === 'accel') {
			transitionMap.left = 'quadDown';
			transitionMap.top = 'quadDown';
			transitionMap.width = 'quadDown';
			transitionMap.height = 'quadDown';
		}
		if (transition === 'decel') {
			transitionMap.left = 'quadUp';
			transitionMap.top = 'quadUp';
			transitionMap.width = 'quadUp';
			transitionMap.height = 'quadUp';
		}
		return {
			left: [pos.left, transitionMap.left],
			top: [pos.top, transitionMap.top],
			width: [pos.width, transitionMap.width],
			height: [pos.height, transitionMap.height],
			opacity: [pos.opacity, transitionMap.opacity],
		};
	}

	waitFor(elem: JQuery) {
		this.activeAnimations = this.activeAnimations.add(elem);
	}

	startAnimations() {
		this.$fx.empty();
		this.activeAnimations = $();
		this.timeOffset = 0;
		this.minDelay = 0;
	}

	finishAnimations() {
		if (this.minDelay || this.timeOffset) {
			this.$delay.delay(Math.max(this.minDelay, this.timeOffset));
			this.activeAnimations = this.activeAnimations.add(this.$delay);
		}
		if (!this.activeAnimations.length) return undefined;
		return this.activeAnimations.promise();
	}

	// Messagebar and log
	/////////////////////////////////////////////////////////////////////

	preemptCatchup() {
		this.log.preemptCatchup();
	}
	message(message: string) {
		if (!this.messagebarOpen) {
			this.messagebarBanners = [];
			this.log.addSpacer();
			if (this.animating) {
				this.$messagebar.toggleClass('expanded', this.messagebarExpanded).html(
					'<div class="messagebar-heading">Battle report <button type="button" class="messagebar-latest" aria-label="Scroll battle report to latest message">Latest</button> <button type="button" class="messagebar-toggle" ' +
					'aria-expanded="' + this.messagebarExpanded + '" aria-label="Expand or collapse battle narration">' + (this.messagebarExpanded ? 'Compact' : 'Expand') + '</button></div>' +
					'<div class="messagebar-content" tabindex="0" role="log" aria-live="polite" ' +
					'aria-label="Current battle narration. Scroll for more; complete history is in the battle log."></div>'
				);
				this.$messagebar.css({
					display: 'block',
					opacity: 0,
					height: 'auto',
				});
				this.$messagebar.animate({
					opacity: 1,
				}, this.battle.messageFadeTime / this.acceleration);
			}
		}
		if (this.battle.hardcoreMode && message.slice(0, 8) === '<small>(') {
			message = '';
		}
		// Collapse only identical holder/ability banners in this visual group; BattleLog retains every line.
		message = message.split('<br />').filter(line => {
			if (!/^\[[^\n]*(?:'|’|&#x27;|&#39;|&apos;)s [^\n]+\]$/.test(line.trim())) return true;
			if (this.messagebarBanners.includes(line)) return false;
			this.messagebarBanners.push(line);
			return true;
		}).join('<br />');
		if (message && this.animating) {
			this.$hiddenMessage.append('<p></p>');
			let $message = this.$hiddenMessage.children().last();
			$message.html(message);
			$message.css({
				display: 'block',
				opacity: 0,
			});
			$message.animate({
				height: 'hide',
			}, 1, () => {
				const contentBefore = this.$messagebar.find('.messagebar-content')[0];
				const followLatest =
					!contentBefore ||
					contentBefore.scrollHeight - contentBefore.scrollTop - contentBefore.clientHeight < 20;
				$message.appendTo(this.$messagebar.find('.messagebar-content'));

				$message.animate({
					height: 'show',
					'padding-bottom': 4,
					opacity: 1,
				}, this.battle.messageFadeTime / this.acceleration, () => {
					const content = this.$messagebar.find('.messagebar-content')[0];
					if (content && followLatest) content.scrollTop = content.scrollHeight;
				});
			});
			this.waitFor($message);
		}
		this.messagebarOpen = true;
	}
	maybeCloseMessagebar(args: Args, kwArgs: KWArgs) {
		if (this.log.battleParser!.sectionBreak(args, kwArgs)) {
			if (!this.messagebarOpen) return false;
			this.closeMessagebar();
			return true;
		}
		return false;
	}
	closeMessagebar() {
		if (this.messagebarOpen) {
			this.messagebarOpen = false;
			this.messagebarBanners = [];
			if (this.animating) {
				this.$messagebar.delay(this.battle.messageShownTime / this.acceleration).animate({
					opacity: 0,
				}, this.battle.messageFadeTime / this.acceleration);
				this.waitFor(this.$messagebar);
			}
			return true;
		}
		return false;
	}

	// General updating
	/////////////////////////////////////////////////////////////////////

	runMoveAnim(moveid: ID, participants: Pokemon[]) {
		if (!this.animating) return;
		let animEntry = BattleMoveAnims[moveid];
		if (this.acceleration >= 2) {
			const targetsSelf = !participants[1] || participants[0] === participants[1];
			const isSpecial = !targetsSelf && this.battle.dex.moves.get(moveid).category === 'Special';
			animEntry = BattleOtherAnims[targetsSelf ? 'fastanimself' : isSpecial ? 'fastanimspecial' : 'fastanimattack'];
		} else if (!animEntry) {
			animEntry = BattleMoveAnims['tackle'];
		}
		animEntry.anim(this, participants.map(p => p.sprite));
	}

	runOtherAnim(moveid: ID, participants: Pokemon[]) {
		if (!this.animating || this.acceleration >= 3) return;
		BattleOtherAnims[moveid].anim(this, participants.map(p => p.sprite));
	}

	runStatusAnim(moveid: ID, participants: Pokemon[]) {
		if (!this.animating || this.acceleration >= 3) return;
		BattleStatusAnims[moveid].anim(this, participants.map(p => p.sprite));
	}

	runResidualAnim(moveid: ID, pokemon: Pokemon) {
		if (!this.animating || this.acceleration >= 3) return;
		BattleMoveAnims[moveid].residualAnim!(this, [pokemon.sprite]);
	}

	runPrepareAnim(moveid: ID, attacker: Pokemon, defender: Pokemon) {
		if (!this.animating || this.acceleration >= 3) return;
		const moveAnim = BattleMoveAnims[moveid];
		if (!moveAnim.prepareAnim) return;
		moveAnim.prepareAnim(this, [attacker.sprite, defender.sprite]);
	}

	updateGen() {
		let gen = this.battle.gen;
		if (Dex.prefs('nopastgens')) gen = 6;
		if (Dex.prefs('bwgfx') && gen > 5) gen = 5;
		this.gen = gen;
		this.activeCount = this.battle.nearSide?.active.length || 1;

		const isSPL = (typeof this.battle.rated === 'string' && this.battle.rated.startsWith("Smogon Premier League"));
		let bg: string;
		if (isSPL) {
			if (gen <= 1) bg = 'fx/bg-gen1-spl.png';
			else if (gen <= 2) bg = 'fx/bg-gen2-spl.png';
			else if (gen <= 3) bg = 'fx/bg-gen3-spl.png';
			else if (gen <= 4) bg = 'fx/bg-gen4-spl.png';
			else bg = 'fx/bg-spl.png';
			this.setBgm(-101);
		} else {
			if (gen <= 1) bg = 'fx/bg-gen1.png?';
			else if (gen <= 2) bg = 'fx/bg-gen2.png?';
			else if (gen <= 3) bg = 'fx/' + BattleBackdropsThree[this.numericId % BattleBackdropsThree.length] + '?';
			else if (gen <= 4) bg = 'fx/' + BattleBackdropsFour[this.numericId % BattleBackdropsFour.length];
			else if (gen <= 5) bg = 'fx/' + BattleBackdropsFive[this.numericId % BattleBackdropsFive.length];
			else bg = 'sprites/gen6bgs/' + BattleBackdrops[this.numericId % BattleBackdrops.length];
		}

		this.backdropImage = bg;
		if (this.$bg) {
			this.$bg.css('background-image', 'url(' + Dex.resourcePrefix + '' + this.backdropImage + ')');
		}
	}

	getDetailsText(pokemon: Pokemon) {
		let name = pokemon.side?.isFar &&
			(this.battle.ignoreOpponent || this.battle.ignoreNicks) ? pokemon.speciesForme : pokemon.name;
		if (name !== pokemon.speciesForme) {
				name += ' (' + pokemon.speciesForme + ')';
		}
		if (pokemon === pokemon.side.active[0]) {
			name += ' (active)';
		} else if (pokemon.fainted) {
			name += ' (fainted)';
		} else {
			let statustext = '';
			if (pokemon.hp !== pokemon.maxhp) {
				statustext += pokemon.getHPText();
			}
			if (pokemon.status) {
				if (statustext) statustext += '|';
				statustext += pokemon.status;
			}
			if (statustext) {
				name += ' (' + statustext + ')';
			}
		}
		return BattleLog.escapeHTML(name);
	}
	getSidebarHTML(side: Side, posStr: string): string {
		let noShow = this.battle.hardcoreMode && this.battle.gen < 7;

		let speciesOverage = this.battle.speciesClause ? Infinity : Math.max(side.pokemon.length - side.totalPokemon, 0);
		const sidebarIcons: (
			['pokemon' | 'pokemon-illusion', number] | ['unrevealed' | 'empty' | 'pseudo-zoroark', null]
		)[] = [];
		const speciesTable: string[] = [];
		let zoroarkRevealed = false;
		let hasIllusion = false;
		if (speciesOverage) {
			for (let i = 0; i < side.pokemon.length; i++) {
				const species = side.pokemon[i].getBaseSpecies().baseSpecies;
				if (speciesOverage && speciesTable.includes(species)) {
					for (const sidebarIcon of sidebarIcons) {
						if (side.pokemon[sidebarIcon[1]!].getBaseSpecies().baseSpecies === species) {
							sidebarIcon[0] = 'pokemon-illusion';
						}
					}
					hasIllusion = true;
					speciesOverage--;
				} else {
					sidebarIcons.push(['pokemon', i]);
					speciesTable.push(species);
					if (['Zoroark', 'Zorua'].includes(species)) {
						zoroarkRevealed = true;
					}
				}
			}
		} else {
			for (let i = 0; i < side.pokemon.length; i++) {
				sidebarIcons.push(['pokemon', i]);
			}
		}
		if (!zoroarkRevealed && hasIllusion && sidebarIcons.length < side.totalPokemon) {
			sidebarIcons.push(['pseudo-zoroark', null]);
		}
		while (sidebarIcons.length < side.totalPokemon) {
			sidebarIcons.push(['unrevealed', null]);
		}
		while (sidebarIcons.length < 6) {
			sidebarIcons.push(['empty', null]);
		}

		let pokemonhtml = '';
		for (let i = 0; i < sidebarIcons.length; i++) {
			const [iconType, pokeIndex] = sidebarIcons[i];
			const poke = pokeIndex !== null ? side.pokemon[pokeIndex] : null;
			const tooltipCode = ` class="picon has-tooltip" data-tooltip="pokemon|${side.n}|${pokeIndex}${iconType === 'pokemon-illusion' ? '|illusion' : ''}"`;
			if (iconType === 'empty') {
				pokemonhtml += `<span class="picon" style="` + Dex.getPokemonIcon('pokeball-none') + `"></span>`;
			} else if (noShow) {
				if (poke?.fainted) {
					pokemonhtml += `<span${tooltipCode} style="` + Dex.getPokemonIcon('pokeball-fainted') + `" aria-label="Fainted"></span>`;
				} else if (poke?.status) {
					pokemonhtml += `<span${tooltipCode} style="` + Dex.getPokemonIcon('pokeball-statused') + `" aria-label="Statused"></span>`;
				} else {
					pokemonhtml += `<span${tooltipCode} style="` + Dex.getPokemonIcon('pokeball') + `" aria-label="Non-statused"></span>`;
				}
			} else if (iconType === 'pseudo-zoroark') {
				pokemonhtml += `<span class="picon" style="` + Dex.getPokemonIcon('zoroark') + `" title="Unrevealed Illusion user" aria-label="Unrevealed Illusion user"></span>`;
			} else if (!poke) {
				pokemonhtml += `<span class="picon" style="` + Dex.getPokemonIcon('pokeball') + `" title="Not revealed" aria-label="Not revealed"></span>`;
			} else if (!poke.ident && this.battle.teamPreviewCount && this.battle.teamPreviewCount < side.pokemon.length) {
				// in VGC (bring 6 pick 4) and other pick-less-than-you-bring formats, this is
				// a pokemon that's been brought but not necessarily picked
				const details = this.getDetailsText(poke);
				pokemonhtml += `<span${tooltipCode} style="` + Dex.getPokemonIcon(poke, !side.isFar) + `;opacity:0.6" aria-label="${details}"></span>`;
			} else {
				const details = this.getDetailsText(poke);
				pokemonhtml += `<span${tooltipCode} style="` + Dex.getPokemonIcon(poke, !side.isFar) + `" aria-label="${details}"></span>`;
			}
			if (i % 3 === 2) pokemonhtml += `</div><div class="teamicons">`;
		}
		pokemonhtml = '<div class="teamicons">' + pokemonhtml + '</div>';
		const ratinghtml = side.rating ? ` title="Rating: ${BattleLog.escapeHTML(side.rating)}"` : ``;
		const faded = side.name ? `` : ` style="opacity: 0.4"`;
		return `<div class="trainer trainer-${posStr}"${faded}><strong${window.app && this.battle.id.startsWith('battle-') ? ` style="color:${BattleLog.usernameColor(toID(side.name))};background:var(--username-bg-${toID(side.name)}, transparent)"` : ''}>${window.app && this.battle.id.startsWith('battle-') ? BattleLog.accountName(side.name) : BattleLog.escapeHTML(side.name)}</strong><div class="trainersprite"${ratinghtml} style="background-image:url(${Dex.resolveAvatar(side.avatar)})"></div>${pokemonhtml}</div>`;
	}
	updateSidebar(side: Side) {
		if (this.battle.gameType === 'freeforall') {
			this.updateLeftSidebar();
			this.updateRightSidebar();
		} else if (side === this.battle.nearSide || side === this.battle.nearSide.ally) {
			this.updateLeftSidebar();
		} else {
			this.updateRightSidebar();
		}
	}
	updateLeftSidebar() {
		const side = this.battle.nearSide;

		if (side.ally) {
			const side2 = side.ally!;
			this.$leftbar.html(this.getSidebarHTML(side, 'near2') + this.getSidebarHTML(side2, 'near'));
		} else if (this.battle.sides.length > 2) { // FFA
			const side2 = this.battle.sides[side.n === 0 ? 3 : 2];
			this.$leftbar.html(this.getSidebarHTML(side2, 'near2') + this.getSidebarHTML(side, 'near'));
		} else {
			this.$leftbar.html(this.getSidebarHTML(side, 'near'));
		}
	}
	updateRightSidebar() {
		const side = this.battle.farSide;

		if (side.ally) {
			const side2 = side.ally!;
			this.$rightbar.html(this.getSidebarHTML(side, 'far2') + this.getSidebarHTML(side2, 'far'));
		} else if (this.battle.sides.length > 2) { // FFA
			const side2 = this.battle.sides[side.n === 0 ? 3 : 2];
			this.$rightbar.html(this.getSidebarHTML(side2, 'far2') + this.getSidebarHTML(side, 'far'));
		} else {
			this.$rightbar.html(this.getSidebarHTML(side, 'far'));
		}
	}
	updateSidebars() {
		this.updateLeftSidebar();
		this.updateRightSidebar();
	}
	updateStatbars() {
		for (const side of this.battle.sides) {
			for (const active of side.active) {
				if (active) active.sprite.updateStatbar(active);
			}
		}
	}

	resetSides(skipEmpty?: boolean) {
		if (!skipEmpty) {
			for (const $spritesContainer of this.$sprites) {
				$spritesContainer.empty();
			}
		}
		for (const side of this.battle.sides) {
			side.z = (side.isFar ? 200 : 0);
			side.missedPokemon?.sprite?.destroy();

			side.missedPokemon = {
				sprite: new PokemonSprite(null, {
					x: side.leftof(this.battle.gameType === 'freeforall' ? -50 : -100),
					y: side.y,
					z: side.z,
					opacity: 0,
				}, this, side.isFar),
			} as any;

			side.missedPokemon.sprite.isMissedPokemon = true;
		}
		if (this.battle.sides.length > 2 && this.sideConditions.length === 2) {
			this.sideConditions.push({}, {});
		}
		this.rebuildTooltips();
	}
	rebuildTooltips() {
		let tooltipBuf = '';
		const tooltips = this.battle.gameType === 'freeforall' ? {
			// FFA battles are visually rendered as triple battle with the center slots empty
			// so we swap the 2nd and 3rd tooltips on each side
			p2b: {top: 70, left: 250, width: 80, height: 100, tooltip: 'activepokemon|1|1'},
			p2a: {top: 90, left: 390, width: 100, height: 100, tooltip: 'activepokemon|1|0'},
			p1a: {top: 200, left: 130, width: 120, height: 160, tooltip: 'activepokemon|0|0'},
			p1b: {top: 200, left: 350, width: 150, height: 160, tooltip: 'activepokemon|0|1'},
		} : {
			p2c: {top: 70, left: 250, width: 80, height: 100, tooltip: 'activepokemon|1|2'},
			p2b: {top: 85, left: 320, width: 90, height: 100, tooltip: 'activepokemon|1|1'},
			p2a: {top: 90, left: 390, width: 100, height: 100, tooltip: 'activepokemon|1|0'},
			p1a: {top: 200, left: 130, width: 120, height: 160, tooltip: 'activepokemon|0|0'},
			p1b: {top: 200, left: 250, width: 150, height: 160, tooltip: 'activepokemon|0|1'},
			p1c: {top: 200, left: 350, width: 150, height: 160, tooltip: 'activepokemon|0|2'},
		};
		for (const id in tooltips) {
			let layout = tooltips[id as 'p1a'];
			tooltipBuf += `<div class="has-tooltip" style="position:absolute;`;
			tooltipBuf += `top:${layout.top}px;left:${layout.left}px;width:${layout.width}px;height:${layout.height}px;`;
			tooltipBuf += `" data-id="${id}" data-tooltip="${layout.tooltip}" data-ownheight="1"></div>`;
		}
		this.$tooltips.html(tooltipBuf);
	}

	teamPreview() {
		let newBGNum = 0;
		for (let siden = 0; siden < 2 || (this.battle.gameType === 'multi' && siden < 4); siden++) {
			let side = this.battle.sides[siden];
			const spriteIndex = +this.battle.viewpointSwitched ^ (siden % 2);
			let textBuf = '';
			let buf = '';
			let buf2 = '';
			this.$sprites[spriteIndex].empty();

			let ludicoloCount = 0;
			let lombreCount = 0;
			for (let i = 0; i < side.pokemon.length; i++) {
				let pokemon = side.pokemon[i];
				if (pokemon.speciesForme === 'Xerneas-*') {
					pokemon.speciesForme = 'Xerneas-Neutral';
				}
				if (pokemon.speciesForme === 'Ludicolo') ludicoloCount++;
				if (pokemon.speciesForme === 'Lombre') lombreCount++;

				let spriteData = Dex.getSpriteData(pokemon, !!spriteIndex, {
					gen: this.gen,
					noScale: true,
					teamPreview: true,
					mod: this.mod,
				});
				let y = 0;
				let x = 0;
				if (spriteIndex) {
					y = 48 + 50 + 3 * (i + 6 - side.pokemon.length);
					x = 48 + 180 + 50 * (i + 6 - side.pokemon.length);
				} else {
					y = 48 + 200 + 3 * i;
					x = 48 + 100 + 50 * i;
				}
				if (textBuf) textBuf += ' / ';
				textBuf += pokemon.speciesForme;
				let url = spriteData.url;
				// if (this.paused) url.replace('/xyani', '/xy').replace('.gif', '.png');
				buf += '<img src="' + url + '" class="team-preview-sprite' + (spriteData.pixelated ? ' pixelated' : '') + '" width="' + spriteData.w + '" height="' + spriteData.h + '" style="position:absolute;top:' + Math.floor(y - spriteData.h / 2) + 'px;left:' + Math.floor(x - spriteData.w / 2) + 'px" />';
				buf2 += '<div style="position:absolute;top:' + (y + 45) + 'px;left:' + (x - 40) + 'px;width:80px;font-size:10px;text-align:center;color:#FFF;">';
				const gender = pokemon.gender;
				if (gender === 'M' || gender === 'F') {
					buf2 += `<img src="${Dex.fxPrefix}gender-${gender.toLowerCase()}.png" alt="${gender}" width="7" height="10" class="pixelated" style="margin-bottom:-1px" /> `;
				}
				if (pokemon.level !== 100) {
					buf2 += '<span style="text-shadow:#000 1px 1px 0,#000 1px -1px 0,#000 -1px 1px 0,#000 -1px -1px 0"><small>L</small>' + pokemon.level + '</span>';
				}
				if (pokemon.item === '(mail)') {
					buf2 += ' <img src="' + Dex.resourcePrefix + 'fx/mail.png" width="8" height="10" alt="F" style="margin-bottom:-1px" />';
				} else if (pokemon.item) {
					buf2 += ' <img src="' + Dex.resourcePrefix + 'fx/item.png" width="8" height="10" alt="F" style="margin-bottom:-1px" />';
				}
				buf2 += '</div>';
			}
			side.totalPokemon = side.pokemon.length;
			if (textBuf) {
				this.log.addDiv('chat battle-history',
					'<strong>' + BattleLog.accountName(side.name) + '\'s team:</strong> <em style="color:#445566;display:block;">' + BattleLog.escapeHTML(textBuf) + '</em>'
				);
			}
			this.$sprites[spriteIndex].html(buf + buf2);

			if (!newBGNum) {
				if (ludicoloCount >= 2) {
					newBGNum = -3;
				} else if (ludicoloCount + lombreCount >= 2) {
					newBGNum = -2;
				}
			}
		}
		if (newBGNum !== 0) {
			this.setBgm(newBGNum);
		}
		this.wait(1000);
		this.updateSidebars();
	}

	showJoinButtons() {
		if (!this.battle.joinButtons) return;
		if (this.battle.ended || this.battle.rated) return;
		if (!this.battle.p1.name) {
			this.$battle.append('<div class="playbutton1"><button name="joinBattle">Join Battle</button></div>');
		}
		if (!this.battle.p2.name) {
			this.$battle.append('<div class="playbutton2"><button name="joinBattle">Join Battle</button></div>');
		}
	}
	hideJoinButtons() {
		if (!this.battle.joinButtons) return;
		this.$battle.find('.playbutton1, .playbutton2').remove();
	}

	pseudoWeatherLeft(pWeather: WeatherState) {
		pWeather = [...pWeather];
		if (toID(pWeather[0]) === 'skyterrain') return '<br />Sky Field';
		if (toID(pWeather[0]) === 'volcanictopterrain') return '<br />Volcanic Top';
		if (toID(pWeather[0]) === 'midnightzoneterrain') return '<br />Midnight Zone';
		const garden = /^flowergarden([1-5])$/.exec(toID(pWeather[0]));
		if (garden) return `<br />Garden ${garden[1]}/5`;
		let buf = '<br />' + Dex.moves.get(pWeather[0]).name;
		if (toID(pWeather[0]) === 'wonderroom') buf += ' · Def ↔ SpD';
		if (!pWeather[1] && pWeather[2]) {
			pWeather[1] = pWeather[2];
			pWeather[2] = 0;
		}
		if (this.battle.gen < 7 && this.battle.hardcoreMode) return buf;
		if (pWeather[2] && pWeather[2] !== pWeather[1]) {
			return buf + ' <small>(' + pWeather[1] + ' or ' + pWeather[2] + ' turns)</small>';
		}
		if (pWeather[1]) {
			return buf + ' <small>(' + pWeather[1] + ' turn' + (pWeather[1] === 1 ? '' : 's') + ')</small>';
		}
		return buf; // weather not found
	}
	sideConditionLeft(cond: [string, number, number, number], isFoe: boolean, all?: boolean) {
		cond = [...cond];
		if (!cond[2] && !cond[3] && !all) return '';
		let buf = `<br />${isFoe && !all ? "Foe's " : ""}${Dex.moves.get(cond[0]).name}`;
		if (this.battle.gen < 7 && this.battle.hardcoreMode) return buf;

		if (!cond[2] && !cond[3]) return buf;
		if (!cond[2] && cond[3]) {
			cond[2] = cond[3];
			cond[3] = 0;
		}
		if (!cond[3] || cond[2] === cond[3]) {
			return buf + ' <small>(' + cond[2] + ' turn' + (cond[2] === 1 ? '' : 's') + ')</small>';
		}
		return buf + ' <small>(' + cond[2] + ' or ' + cond[3] + ' turns)</small>';
	}
	weatherLeft() {
		if (this.battle.gen < 7 && this.battle.hardcoreMode) return '';

		let weatherhtml = ``;

		if (this.battle.weather) {
			const weatherNameTable: {[id: string]: string} = {
				sunnyday: 'Sun',
				desolateland: 'Intense Sun',
				raindance: 'Rain',
				primordialsea: 'Heavy Rain',
				sandstorm: 'Sandstorm',
				hail: 'Hail',
				snow: 'Snow',
				deltastream: 'Strong Winds',
			};
			weatherhtml = `${weatherNameTable[this.battle.weather] || this.battle.weather}`;
			if (this.battle.weatherMinTimeLeft !== 0 && this.battle.weatherMinTimeLeft !== this.battle.weatherTimeLeft) {
				weatherhtml += ` <small>(${this.battle.weatherMinTimeLeft} or ${this.battle.weatherTimeLeft} turns)</small>`;
			} else if (this.battle.weatherTimeLeft !== 0) {
				weatherhtml += ` <small>(${this.battle.weatherTimeLeft} turn${this.battle.weatherTimeLeft === 1 ? '' : 's'})</small>`;
			}
			const nullifyWeather = this.battle.abilityActive(['Air Lock', 'Cloud Nine']);
			weatherhtml = `${nullifyWeather ? '<s>' : ''}${weatherhtml}${nullifyWeather ? '</s>' : ''}`;
		}

		for (const pseudoWeather of this.battle.pseudoWeather) {
			weatherhtml += this.pseudoWeatherLeft(pseudoWeather);
		}

		return weatherhtml;
	}
	sideConditionsLeft(side: Side, all?: boolean) {
		let buf = ``;
		for (const id in side.sideConditions) {
			buf += this.sideConditionLeft(side.sideConditions[id], side.isFar, all);
		}
		return buf;
	}
	upkeepWeather() {
		const isIntense = ['desolateland', 'primordialsea', 'deltastream'].includes(this.curWeather);
		this.$weather.animate({
			opacity: 1.0,
		}, 300).animate({
			opacity: isIntense ? 0.9 : 0.5,
		}, 300);
	}
	updateWeather(instant?: boolean) {
		if (!this.animating) return;
		const auraID = this.battle.pseudoWeather.map(([name]) => toID(name)).find(id =>
			/^(electric|grassy|misty|psychic|rainbow|frozen|ashen|rift|haunted|bewitched)aura$/.test(id));
		this.$aura.attr('class', auraID ? 'battle-aura ' + auraID : 'battle-aura').toggle(!!auraID);
		let isIntense = false;
		let weather = this.battle.weather;
		if (this.battle.abilityActive(['Air Lock', 'Cloud Nine'])) {
			weather = '' as ID;
		}
		let terrain = '' as ID;
		let room = '' as ID;
		for (const pseudoWeatherData of this.battle.pseudoWeather) {
			const field = this.battle.getTerrainId(pseudoWeatherData[0]);
			if (field) terrain = field;
			const id = toID(pseudoWeatherData[0]);
			if (!/^(electric|grassy|misty|psychic|rainbow|frozen|ashen|rift|haunted|bewitched)aura$/.test(id)) room = id;
		}
		if (!terrain) terrain = room;
		if (weather === 'desolateland' || weather === 'primordialsea' || weather === 'deltastream') {
			isIntense = true;
		}

		let weatherhtml = this.weatherLeft();
		for (const side of this.battle.sides) {
			weatherhtml += this.sideConditionsLeft(side);
		}
		if (weatherhtml) weatherhtml = `<br />` + weatherhtml;

		if (!instant && this.acceleration >= 3) {
			this.$weather.stop(true, true).html('<em>' + weatherhtml + '</em>');
			this.$weather.attr('class', weather ? 'weather ' + weather + 'weather' : 'weather');
			this.$weather.css('opacity', isIntense || !weather ? 0.9 : 0.5);
			this.terrainAnimationToken++;
			this.$terrain.stop(true, true).attr('class', terrain ? 'weather ' + terrain + 'weather' : 'weather');
			this.$terrain.css({top: 0, opacity: 1});
			this.curWeather = weather;
			this.curTerrain = terrain;
			return;
		}

		if (instant) {
			this.$weather.html('<em>' + weatherhtml + '</em>');
			if (this.curWeather === weather && this.curTerrain === terrain) return;
			this.terrainAnimationToken++;
			this.$terrain.stop(true, true);
			this.$terrain.attr('class', terrain ? 'weather ' + terrain + 'weather' : 'weather');
			this.curTerrain = terrain;
			this.$weather.attr('class', weather ? 'weather ' + weather + 'weather' : 'weather');
			this.$weather.css('opacity', isIntense || !weather ? 0.9 : 0.5);
			this.curWeather = weather;
			return;
		}

		if (weather !== this.curWeather) {
			this.$weather.animate({
				opacity: 0,
			}, this.curWeather ? 300 : 100, () => {
				this.$weather.html('<em>' + weatherhtml + '</em>');
				this.$weather.attr('class', weather ? 'weather ' + weather + 'weather' : 'weather');
				this.$weather.animate({opacity: isIntense || !weather ? 0.9 : 0.5}, 300);
			});
			this.curWeather = weather;
		} else {
			this.$weather.html('<em>' + weatherhtml + '</em>');
		}

		if (terrain !== this.curTerrain) {
			const terrainAnimationToken = ++this.terrainAnimationToken;
			this.$terrain.stop(true, true).animate({
				top: 360,
				opacity: 0,
			}, this.curTerrain ? 400 : 1, () => {
				if (terrainAnimationToken !== this.terrainAnimationToken) return;
				this.$terrain.attr('class', terrain ? 'weather ' + terrain + 'weather' : 'weather');
				this.$terrain.animate({top: 0, opacity: 1}, 400);
			});
			this.curTerrain = terrain;
		}
	}
	resetTurn() {
		if (this.battle.turn <= 0) {
			this.$turn.html('');
			return;
		}
		this.$turn.html('<div class="turn has-tooltip" data-tooltip="field" data-ownheight="1">Turn ' + this.battle.turn + '</div>');
	}
	incrementTurn() {
		if (!this.animating) return;

		const turn = this.battle.turn;
		if (turn <= 0) return;
		const $prevTurn = this.$turn.children();
		const $newTurn = $(
			'<div class="turn has-tooltip" data-tooltip="field" data-ownheight="1">Turn ' + turn + '</div>'
		);
		$newTurn.css({
			opacity: 0,
			left: 160,
		});
		this.$turn.append($newTurn);
		$newTurn.animate({
			opacity: 1,
			left: 110,
		}, 500).animate({
			opacity: .4,
		}, 1500);
		$prevTurn.animate({
			opacity: 0,
			left: 60,
		}, 500, () => {
			$prevTurn.remove();
		});
		this.updateAcceleration();
		this.wait(500 / this.acceleration);
	}
	updateAcceleration() {
		if (this.battle.turnsSinceMoved > 2) {
			this.acceleration = (this.battle.messageFadeTime < 150 ? 2 : 1) * Math.min(this.battle.turnsSinceMoved - 1, 3);
		} else {
			this.acceleration = (this.battle.messageFadeTime < 150 ? 2 : 1);
			if (this.battle.messageFadeTime < 50) this.acceleration = 3;
		}
	}

	addPokemonSprite(pokemon: Pokemon) {
		const sprite = new PokemonSprite(Dex.getSpriteData(pokemon, pokemon.side.isFar, {
			gen: this.gen,
			mod: this.mod,
		}), {
			x: pokemon.side.x,
			y: pokemon.side.y,
			z: pokemon.side.z,
			opacity: 0,
		}, this, pokemon.side.isFar);
		if (sprite.$el) this.$sprites[+pokemon.side.isFar].append(sprite.$el);
		return sprite;
	}

	addSideCondition(siden: number, id: ID, instant?: boolean) {
		if (!this.animating) return;
		const side = this.battle.sides[siden];
		const spriteIndex = +side.isFar;
		let x = side.x;
		let y = side.y;
		if (this.battle.gameType === 'freeforall') {
			x += side.isFar ? 20 : -20;
			if (side.n > 1) {
				x += (side.isFar ? -140 : 140);
				y += side.isFar ? 14 : -20;
			}
		}

		// Refresh hazards from current state: swaps can reduce layers or reapply an existing hazard.
		// Destroy the previous sprites first so none become untracked arena artifacts.
		if (['spikes', 'toxicspikes', 'stealthrock', 'stickyweb', 'gmaxsteelsurge'].includes(id)) {
			this.removeSideCondition(siden, id);
		}

		switch (id) {
		case 'auroraveil':
			const auroraveil = new Sprite(BattleEffects.auroraveil, {
				display: 'block',
				x,
				y,
				z: side.behind(-14),
				xscale: 1,
				yscale: 0,
				opacity: 0.1,
			}, this);
			this.$spritesFront[spriteIndex].append(auroraveil.$el!);
			this.sideConditions[siden][id] = [auroraveil];
			auroraveil.anim({
				opacity: 0.7,
				time: instant ? 0 : 400,
			}).anim({
				opacity: 0.3,
				time: instant ? 0 : 300,
			});
			break;
		case 'atlantiswall': {
			const atlantiswall = new Sprite(BattleEffects.atlantiswall, {
				display: 'block',
				x,
				y,
				z: side.behind(-14),
				xscale: 1,
				yscale: 0,
				opacity: 0.1,
			}, this);
			this.$spritesFront[spriteIndex].append(atlantiswall.$el!);
			this.sideConditions[siden][id] = [atlantiswall];
			atlantiswall.anim({
				opacity: 0.7,
				time: instant ? 0 : 400,
			}).anim({
				opacity: 0.3,
				time: instant ? 0 : 300,
			});
			break;
		}
		case 'arenitewall': {
			const arenitewall = new Sprite(BattleEffects.reflect, {
				display: 'block',
				x,
				y,
				z: side.behind(-17),
				xscale: 1,
				yscale: 0,
				opacity: 0.1,
			}, this);
			this.$spritesFront[spriteIndex].append(arenitewall.$el!);
			this.sideConditions[siden][id] = [arenitewall];
			arenitewall.anim({
				opacity: 0.7,
				time: instant ? 0 : 400,
			}).anim({
				opacity: 0.3,
				time: instant ? 0 : 300,
			});
			break;
		}
		case 'reflect':
			const reflect = new Sprite(BattleEffects.reflect, {
				display: 'block',
				x,
				y,
				z: side.behind(-17),
				xscale: 1,
				yscale: 0,
				opacity: 0.1,
			}, this);
			this.$spritesFront[spriteIndex].append(reflect.$el!);
			this.sideConditions[siden][id] = [reflect];
			reflect.anim({
				opacity: 0.7,
				time: instant ? 0 : 400,
			}).anim({
				opacity: 0.3,
				time: instant ? 0 : 300,
			});
			break;
		case 'safeguard':
			const safeguard = new Sprite(BattleEffects.safeguard, {
				display: 'block',
				x,
				y,
				z: side.behind(-20),
				xscale: 1,
				yscale: 0,
				opacity: 0.1,
			}, this);
			this.$spritesFront[spriteIndex].append(safeguard.$el!);
			this.sideConditions[siden][id] = [safeguard];
			safeguard.anim({
				opacity: 0.7,
				time: instant ? 0 : 400,
			}).anim({
				opacity: 0.3,
				time: instant ? 0 : 300,
			});
			break;
		case 'lightscreen':
			const lightscreen = new Sprite(BattleEffects.lightscreen, {
				display: 'block',
				x,
				y,
				z: side.behind(-23),
				xscale: 1,
				yscale: 0,
				opacity: 0.1,
			}, this);
			this.$spritesFront[spriteIndex].append(lightscreen.$el!);
			this.sideConditions[siden][id] = [lightscreen];
			lightscreen.anim({
				opacity: 0.7,
				time: instant ? 0 : 400,
			}).anim({
				opacity: 0.3,
				time: instant ? 0 : 300,
			});
			break;
		case 'mist':
			const mist = new Sprite(BattleEffects.mist, {
				display: 'block',
				x,
				y,
				z: side.behind(-27),
				xscale: 1,
				yscale: 0,
				opacity: 0.1,
			}, this);
			this.$spritesFront[spriteIndex].append(mist.$el!);
			this.sideConditions[siden][id] = [mist];
			mist.anim({
				opacity: 0.7,
				time: instant ? 0 : 400,
			}).anim({
				opacity: 0.3,
				time: instant ? 0 : 300,
			});
			break;
		case 'stealthrock':
			const rock1 = new Sprite(BattleEffects.rock1, {
				display: 'block',
				x: x + side.leftof(-40),
				y: y - 10,
				z: side.z,
				opacity: 0.5,
				scale: 0.2,
			}, this);

			const rock2 = new Sprite(BattleEffects.rock2, {
				display: 'block',
				x: x + side.leftof(-20),
				y: y - 40,
				z: side.z,
				opacity: 0.5,
				scale: 0.2,
			}, this);

			const rock3 = new Sprite(BattleEffects.rock1, {
				display: 'block',
				x: x + side.leftof(30),
				y: y - 20,
				z: side.z,
				opacity: 0.5,
				scale: 0.2,
			}, this);

			const rock4 = new Sprite(BattleEffects.rock2, {
				display: 'block',
				x: x + side.leftof(10),
				y: y - 30,
				z: side.z,
				opacity: 0.5,
				scale: 0.2,
			}, this);

			this.$spritesFront[spriteIndex].append(rock1.$el!);
			this.$spritesFront[spriteIndex].append(rock2.$el!);
			this.$spritesFront[spriteIndex].append(rock3.$el!);
			this.$spritesFront[spriteIndex].append(rock4.$el!);
			this.sideConditions[siden][id] = [rock1, rock2, rock3, rock4];
			break;
		case 'gmaxsteelsurge':
			const surge1 = new Sprite(BattleEffects.greenmetal1, {
				display: 'block',
				x: x + side.leftof(-30),
				y: y - 20,
				z: side.z,
				opacity: 0.5,
				scale: 0.8,
			}, this);
			const surge2 = new Sprite(BattleEffects.greenmetal2, {
				display: 'block',
				x: x + side.leftof(35),
				y: y - 15,
				z: side.z,
				opacity: 0.5,
				scale: 0.8,
			}, this);
			const surge3 = new Sprite(BattleEffects.greenmetal1, {
				display: 'block',
				x: x + side.leftof(50),
				y: y - 10,
				z: side.z,
				opacity: 0.5,
				scale: 0.8,
			}, this);

			this.$spritesFront[spriteIndex].append(surge1.$el!);
			this.$spritesFront[spriteIndex].append(surge2.$el!);
			this.$spritesFront[spriteIndex].append(surge3.$el!);
			this.sideConditions[siden][id] = [surge1, surge2, surge3];
			break;
		case 'spikes':
			let spikeArray = this.sideConditions[siden]['spikes'];
			if (!spikeArray) {
				spikeArray = [];
				this.sideConditions[siden]['spikes'] = spikeArray;
			}
			let levels = this.battle.sides[siden].sideConditions['spikes'][1];
			if (spikeArray.length < 1 && levels >= 1) {
				const spike1 = new Sprite(BattleEffects.caltrop, {
					display: 'block',
					x: x - 25,
					y: y - 40,
					z: side.z,
					scale: 0.3,
				}, this);
				this.$spritesFront[spriteIndex].append(spike1.$el!);
				spikeArray.push(spike1);
			}
			if (spikeArray.length < 2 && levels >= 2) {
				const spike2 = new Sprite(BattleEffects.caltrop, {
					display: 'block',
					x: x + 30,
					y: y - 45,
					z: side.z,
					scale: .3,
				}, this);
				this.$spritesFront[spriteIndex].append(spike2.$el!);
				spikeArray.push(spike2);
			}
			if (spikeArray.length < 3 && levels >= 3) {
				const spike3 = new Sprite(BattleEffects.caltrop, {
					display: 'block',
					x: x + 50,
					y: y - 40,
					z: side.z,
					scale: .3,
				}, this);
				this.$spritesFront[spriteIndex].append(spike3.$el!);
				spikeArray.push(spike3);
			}
			break;
		case 'toxicspikes':
			let tspikeArray = this.sideConditions[siden]['toxicspikes'];
			if (!tspikeArray) {
				tspikeArray = [];
				this.sideConditions[siden]['toxicspikes'] = tspikeArray;
			}
			let tspikeLevels = this.battle.sides[siden].sideConditions['toxicspikes'][1];
			if (tspikeArray.length < 1 && tspikeLevels >= 1) {
				const tspike1 = new Sprite(BattleEffects.poisoncaltrop, {
					display: 'block',
					x: x + 5,
					y: y - 40,
					z: side.z,
					scale: 0.3,
				}, this);
				this.$spritesFront[spriteIndex].append(tspike1.$el!);
				tspikeArray.push(tspike1);
			}
			if (tspikeArray.length < 2 && tspikeLevels >= 2) {
				const tspike2 = new Sprite(BattleEffects.poisoncaltrop, {
					display: 'block',
					x: x - 15,
					y: y - 35,
					z: side.z,
					scale: .3,
				}, this);
				this.$spritesFront[spriteIndex].append(tspike2.$el!);
				tspikeArray.push(tspike2);
			}
			break;
		case 'stickyweb':
			const web = new Sprite(BattleEffects.web, {
				display: 'block',
				x: x + 15,
				y: y - 35,
				z: side.z,
				opacity: 0.4,
				scale: 0.7,
			}, this);
			this.$spritesFront[spriteIndex].append(web.$el!);
			this.sideConditions[siden][id] = [web];
			break;
		}
	}
	removeSideCondition(siden: number, id: ID) {
		if (!this.animating) return;
		if (this.sideConditions[siden][id]) {
			for (const sprite of this.sideConditions[siden][id]) sprite.destroy();
			delete this.sideConditions[siden][id];
		}
	}
	resetSideConditions() {
		for (let siden = 0; siden < this.sideConditions.length; siden++) {
			for (const id in this.sideConditions[siden]) {
				this.removeSideCondition(siden, id as ID);
			}
			for (const id in this.battle.sides[siden].sideConditions) {
				this.addSideCondition(siden, id as ID, true);
			}
		}
	}

	typeAnim(pokemon: Pokemon, types: string) {
		const result = BattleLog.escapeHTML(types).split('/').map(type =>
			'<img src="' + Dex.resourcePrefix + 'sprites/types/' + type + '.png" alt="' + type + '" class="pixelated" />'
		).join(' ');
		this.resultAnim(pokemon, result, 'neutral');
	}
	resultAnim(pokemon: Pokemon, result: string, type: 'bad' | 'good' | 'neutral' | StatusName) {
		if (!this.animating) return;
		let $effect = $('<div class="result ' + type + 'result"><strong>' + result + '</strong></div>');
		this.$fx.append($effect);
		$effect.delay(this.timeOffset).css({
			display: 'block',
			opacity: 0,
			top: pokemon.sprite.top - 5,
			left: pokemon.sprite.left - 75,
		}).animate({
			opacity: 1,
		}, 1);
		$effect.animate({
			opacity: 0,
			top: pokemon.sprite.top - 65,
		}, 1000, 'swing');
		this.wait(this.acceleration < 2 ? 350 : 250);
		pokemon.sprite.updateStatbar(pokemon);
		if (this.acceleration < 3) this.waitFor($effect);
	}
	abilityActivateAnim(pokemon: Pokemon, result: string) {
		if (!this.animating) return;
		this.$fx.append('<div class="result abilityresult"><strong>' + result + '</strong></div>');
		let $effect = this.$fx.children().last();
		const sprite = pokemon.sprite;
		// Dock the announcement above the name, or beside the sprite if the top is occupied.
		const above = sprite.statbarTop >= 20;
		const side = sprite.isFrontSprite ? -1 : 1;
		$effect.delay(this.timeOffset).css({
			display: 'block',
			opacity: 0,
			top: above ? sprite.statbarTop - 19 : sprite.top + 12,
			left: above ? sprite.statbarLeft + 6 : Math.max(104, Math.min(386, sprite.left - 75 + side * 123)),
		}).animate({
			opacity: 1,
		}, 1);
		$effect.delay(800).animate({
			opacity: 0,
		}, 400, 'swing');
		this.wait(100);
		pokemon.sprite.updateStatbar(pokemon);
		if (this.acceleration < 3) this.waitFor($effect);
	}
	damageAnim(pokemon: Pokemon, damage: number | string, showResult = true) {
		if (!this.animating) return;
		if (!pokemon.sprite.$statbar) return;
		pokemon.sprite.updateHPText(pokemon);

		let $hp = pokemon.sprite.$statbar.find('div.hp');
		let w = pokemon.hpWidth(150);
		let hpcolor = BattleScene.getHPColor(pokemon);
		let callback;
		if (hpcolor === 'y') {
			callback = () => { $hp.addClass('hp-yellow'); };
		}
		if (hpcolor === 'r') {
			callback = () => { $hp.addClass('hp-yellow hp-red'); };
		}

		if (damage === '100%' && pokemon.hp > 0) damage = '99%';
		if (showResult) this.resultAnim(pokemon, this.battle.hardcoreMode ? 'Damage' : '&minus;' + damage, 'bad');

		$hp.animate({
			width: w,
			'border-right-width': w ? 1 : 0,
		}, 350, callback);
	}
	healAnim(pokemon: Pokemon, damage: number | string, showResult = true) {
		if (!this.animating) return;
		if (!pokemon.sprite.$statbar) return;
		pokemon.sprite.updateHPText(pokemon);

		let $hp = pokemon.sprite.$statbar.find('div.hp');
		let w = pokemon.hpWidth(150);
		let hpcolor = BattleScene.getHPColor(pokemon);
		let callback;
		if (hpcolor === 'g') {
			callback = () => { $hp.removeClass('hp-yellow hp-red'); };
		}
		if (hpcolor === 'y') {
			callback = () => { $hp.removeClass('hp-red'); };
		}

		if (showResult) this.resultAnim(pokemon, this.battle.hardcoreMode ? 'Heal' : '+' + damage, 'good');

		$hp.animate({
			width: w,
			'border-right-width': w ? 1 : 0,
		}, 350, callback);
	}

	// Sprite methods
	/////////////////////////////////////////////////////////////////////

	removeEffect(pokemon: Pokemon, id: ID, instant?: boolean) {
		return pokemon.sprite.removeEffect(id, instant);
	}
	addEffect(pokemon: Pokemon, id: ID, instant?: boolean) {
		return pokemon.sprite.addEffect(id, instant);
	}
	animSummon(pokemon: Pokemon, slot: number, instant?: boolean) {
		return pokemon.sprite.animSummon(pokemon, slot, instant);
	}
	animUnsummon(pokemon: Pokemon, instant?: boolean) {
		return pokemon.sprite.animUnsummon(pokemon, instant);
	}
	animDragIn(pokemon: Pokemon, slot: number) {
		return pokemon.sprite.animDragIn(pokemon, slot);
	}
	animDragOut(pokemon: Pokemon) {
		return pokemon.sprite.animDragOut(pokemon);
	}
	resetStatbar(pokemon: Pokemon, startHidden?: boolean) {
		return pokemon.sprite.resetStatbar(pokemon, startHidden);
	}
	updateStatbar(pokemon: Pokemon, updatePrevhp?: boolean, updateHp?: boolean) {
		return pokemon.sprite.updateStatbar(pokemon, updatePrevhp, updateHp);
	}
	updateStatbarIfExists(pokemon: Pokemon, updatePrevhp?: boolean, updateHp?: boolean) {
		return pokemon.sprite.updateStatbarIfExists(pokemon, updatePrevhp, updateHp);
	}
	animTransform(pokemon: Pokemon, isCustomAnim?: boolean, isPermanent?: boolean) {
		return pokemon.sprite.animTransform(pokemon, isCustomAnim, isPermanent);
	}
	clearEffects(pokemon: Pokemon) {
		return pokemon.sprite.clearEffects();
	}
	removeTransform(pokemon: Pokemon) {
		return pokemon.sprite.removeTransform();
	}
	animFaint(pokemon: Pokemon) {
		return pokemon.sprite.animFaint(pokemon);
	}
	animReset(pokemon: Pokemon) {
		return pokemon.sprite.animReset();
	}
	anim(pokemon: Pokemon, end: ScenePos, transition?: string) {
		return pokemon.sprite.anim(end, transition);
	}
	beforeMove(pokemon: Pokemon) {
		return pokemon.sprite.beforeMove();
	}
	afterMove(pokemon: Pokemon) {
		return pokemon.sprite.afterMove();
	}

	// Misc
	/////////////////////////////////////////////////////////////////////

	setFrameHTML(html: any) {
		this.customControls = true;
		this.$frame.html(html);
	}
	setControlsHTML(html: any) {
		this.customControls = true;
		let $controls = this.$frame.parent().children('.battle-controls');
		$controls.html(html);
	}

	preloadImage(url: string) {
		let token = url.replace(/\.(gif|png)$/, '').replace(/\//g, '-');
		if (this.preloadCache[token]) {
			return;
		}
		this.preloadNeeded++;
		this.preloadCache[token] = new Image();
		this.preloadCache[token].onload = () => {
			this.preloadDone++;
		};
		this.preloadCache[token].src = url;
	}
	preloadEffects() {
		for (let i in BattleEffects) {
			if (i === 'alpha' || i === 'omega') continue;
			const url = BattleEffects[i].url;
			if (url) this.preloadImage(url);
		}
		this.preloadImage(Dex.resourcePrefix + 'sprites/ani/substitute.gif');
		this.preloadImage(Dex.resourcePrefix + 'sprites/ani-back/substitute.gif');
	}
	rollBgm() {
		this.setBgm(1 + this.numericId % 15);
	}
	setBgm(bgmNum: number) {
		if (this.bgmNum === bgmNum) return;
		this.bgmNum = bgmNum;

		switch (bgmNum) {
		case -1:
			this.bgm = BattleSound.loadBgm('audio/bw2-homika-dogars.mp3', 1661, 68131, this.bgm);
			break;
		case -2:
			this.bgm = BattleSound.loadBgm('audio/xd-miror-b.mp3', 9000, 57815, this.bgm);
			break;
		case -3:
			this.bgm = BattleSound.loadBgm('audio/colosseum-miror-b.mp3', 896, 47462, this.bgm);
			break;
		case 1:
			this.bgm = BattleSound.loadBgm('audio/dpp-trainer.mp3', 13440, 96959, this.bgm);
			break;
		case 2:
			this.bgm = BattleSound.loadBgm('audio/dpp-rival.mp3', 13888, 66352, this.bgm);
			break;
		case 3:
			this.bgm = BattleSound.loadBgm('audio/hgss-johto-trainer.mp3', 23731, 125086, this.bgm);
			break;
		case 4:
			this.bgm = BattleSound.loadBgm('audio/hgss-kanto-trainer.mp3', 13003, 94656, this.bgm);
			break;
		case 5:
			this.bgm = BattleSound.loadBgm('audio/bw-trainer.mp3', 14629, 110109, this.bgm);
			break;
		case 6:
			this.bgm = BattleSound.loadBgm('audio/bw-rival.mp3', 19180, 57373, this.bgm);
			break;
		case 7:
			this.bgm = BattleSound.loadBgm('audio/bw-subway-trainer.mp3', 15503, 110984, this.bgm);
			break;
		case 8:
			this.bgm = BattleSound.loadBgm('audio/bw2-kanto-gym-leader.mp3', 14626, 58986, this.bgm);
			break;
		case 9:
			this.bgm = BattleSound.loadBgm('audio/bw2-rival.mp3', 7152, 68708, this.bgm);
			break;
		case 10:
			this.bgm = BattleSound.loadBgm('audio/xy-trainer.mp3', 7802, 82469, this.bgm);
			break;
		case 11:
			this.bgm = BattleSound.loadBgm('audio/xy-rival.mp3', 7802, 58634, this.bgm);
			break;
		case 12:
			this.bgm = BattleSound.loadBgm('audio/oras-trainer.mp3', 13579, 91548, this.bgm);
			break;
		case 13:
			this.bgm = BattleSound.loadBgm('audio/oras-rival.mp3', 14303, 69149, this.bgm);
			break;
		case 14:
			this.bgm = BattleSound.loadBgm('audio/sm-trainer.mp3', 8323, 89230, this.bgm);
			break;
		case -101:
			this.bgm = BattleSound.loadBgm('audio/spl-elite4.mp3', 3962, 152509, this.bgm);
			break;
		case 15:
		default:
			this.bgm = BattleSound.loadBgm('audio/sm-rival.mp3', 11389, 62158, this.bgm);
			break;
		}

		this.updateBgm();
	}
	updateBgm() {
		/**
		 * - not playing in non-battle RoomGames before `|start` (turn -1)
		 * - not playing at team preview in replays (paused)
		 * - playing at team preview in games (turn 0)
		 * - playing during the game (turn 1+)
		 * - not playing while paused
		 * - playing while waiting for players to choose moves (atQueueEnd && !ended)
		 * - not playing after the game has ended
		 */
		const nowPlaying = (
			this.battle.turn >= 0 && !this.battle.ended && !this.battle.paused
		);
		if (nowPlaying) {
			if (!this.bgm) this.rollBgm();
			this.bgm!.resume();
		} else if (this.bgm) {
			this.bgm.pause();
		}
	}
	resetBgm() {
		if (this.bgm) this.bgm.stop();
	}
	destroy() {
		this.log.destroy();
		if (this.$frame) {
			this.$frame.empty();
			// listeners set by BattleTooltips
			this.$frame.off();
		}
		if (this.bgm) {
			this.bgm.destroy();
			this.bgm = null;
		}
		this.battle = null!;
	}
	static getHPColor(pokemon: {hp: number, maxhp: number}) {
		let ratio = pokemon.hp / pokemon.maxhp;
		if (ratio > 0.5) return 'g';
		if (ratio > 0.2) return 'y';
		return 'r';
	}
}

export interface ScenePos {
	/** - left, + right */
	x?: number;
	/** - down, + up */
	y?: number;
	/** - player, + opponent */
	z?: number;
	scale?: number;
	xscale?: number;
	yscale?: number;
	opacity?: number;
	time?: number;
	display?: string;
}
interface InitScenePos {
	x: number;
	y: number;
	z: number;
	scale?: number;
	xscale?: number;
	yscale?: number;
	opacity?: number;
	time?: number;
	display?: string;
}

export class Sprite {
	scene: BattleScene;
	$el: JQuery = null!;
	sp: SpriteData;
	x: number;
	y: number;
	z: number;
	constructor(spriteData: SpriteData | null, pos: InitScenePos, scene: BattleScene) {
		this.scene = scene;
		let sp = null;
		if (spriteData) {
			sp = spriteData;
			let rawHTML = sp.rawHTML ||
				'<img src="' + sp.url + '" style="display:none;position:absolute"' + (sp.pixelated ? ' class="pixelated"' : '') + ' />';
			this.$el = $(rawHTML);
		} else {
			sp = {
				w: 0,
				h: 0,
				url: '',
			};
		}
		this.sp = sp;

		this.x = pos.x;
		this.y = pos.y;
		this.z = pos.z;
		if (pos.opacity !== 0 && spriteData) this.$el!.css(scene.pos(pos, sp));

		if (!spriteData) {
			this.delay = function () { return this; };
			this.anim = function () { return this; };
		}
	}

	destroy() {
		if (this.$el) this.$el.remove();
		this.$el = null!;
		this.scene = null!;
	}
	delay(time: number) {
		this.$el!.delay(time);
		return this;
	}
	anim(end: ScenePos, transition?: string) {
		end = {
			x: this.x,
			y: this.y,
			z: this.z,
			scale: 1,
			opacity: 1,
			time: 500,
			...end,
		};
		if (end.time === 0) {
			this.$el!.css(this.scene.pos(end, this.sp));
			return this;
		}
		this.$el!.animate(this.scene.posT(end, this.sp, transition, this), end.time!);
		return this;
	}
}

// Charging and ready badges use the same payoff text.
const pressurePayoffs = {
	daybreakready: 'Next Fire or Bug hit restores sun or heals 1/8 HP in sun. If weather is locked, stay ready.',
	suncrestready: 'Next Fire or Flying hit — Clear your side’s Stealth Rock.',
	breachready: 'Next Water, pulse or bullet hit — Break Reflect, Light Screen and Aurora Veil after damage.',
	wildbloomready: 'Next Grass or Poison hit — Poison one surviving foe if possible.',
	icecrownready: 'Next Water, Steel or Ice hit — Heal 1/8 HP and start 3 turns of hail unless it’s already hailing.',
	tidecrownready: 'Next Water, Steel or Flying hit — Heal 1/8 HP and start 3 turns of rain unless it’s already raining.',
	bedrockready: 'Next Ground or Steel hit — Set Reflect for 3 turns.',
	feverready: 'Next Fire or Poison hit — Badly poison a healthy foe. Against a poisoned foe, block healing for 3 turns and heal 1/8 HP.',
	pincerready: 'Next Dark, Poison, Bug or biting hit — Lower one foe’s Defense and Speed by 1.',
	kiaiready: 'Next Fighting or punching hit — Guaranteed critical hit and heals 1/8 HP.',
	titanchiready: 'Next Fighting or punching hit — Set Reflect and Mist for 3 turns and recover 1/8 HP.',
	dynamoready: 'Next Electric or Fighting hit — Paralyze one foe and set Light Screen for 3 turns.',
	furnaceready: 'Next Fire or Fighting hit — Burn one foe and set Reflect for 3 turns.',
	siegeready: 'Next Poison or Ground hit — Break opposing screens after damage and lower one foe’s Defense and Sp. Def by 1.',
	regencyready: 'Next Poison or Ground hit — Heal the active team by 1/6 HP and set Mist for 3 turns.',
	glaciation: 'At 1 heal 1/8. At 2 protect the Court from 25% of the next hit. At 3, Puck summons hail for 5 turns. For 3 turns, Ice attacks gain 25% power and ignore Ice’s resistance. Special hits deal 20% less.',
	rainbowsword: 'Next successful slice gains 50% instead of 20% and ignores defensive boosts. Uses the best of its own and the last two charged types, keeping original STAB.',
	razorplumeready: 'Next Steel, Flying or slicing hit — Set one layer of Spikes.',
	dewdropready: 'Next Dragon or Water hit — Heal the active team by 1/8 HP and set Safeguard for 3 turns.',
	shellguardready: 'Next Dragon or Steel hit — Clear your stat drops and set Reflect for 3 turns.',
	deadeyeready: 'Next Water or Dragon hit — Gain Laser Focus for your next attack.',
	tempestready: 'Heal another 1/16 HP and call 5 turns of rain and Electric Aura where allowed. The field stays in place.',
	stormfangready: 'Next Electric hit — Rain or hitting a paralyzed foe fills both charges. The payoff paralyzes the foe or heals 1/4 HP if already paralyzed.',
	pealready: 'Next sound or Steel hit — Heal Bell cures party status, sets Safeguard and heals you by 1/8 max HP (1/4 if cured).',
	requiemready: 'Next sound or Ghost hit — Set Light Screen and Mist for 3 turns to reduce special damage and block opposing stat drops.',
	devotionready: 'Next Fairy or Psychic hit — Heal yourself and active allies by 1/8 max HP and set Safeguard for 3 turns.',
	threefoldruinready: 'Next Dark or Dragon hit — Threefold Ruin removes Reflect, Light Screen and Aurora Veil after damage and Taunts one surviving foe for 2 turns.',
	riptideready: 'The next Water or Dark hit lowers one foe’s Attack and Sp. Atk by 1 stage.',
	cosmicspinready: 'Next Water or Psychic hit — Cosmic Spin clears entry hazards on your side and raises Speed by 1 stage.',
	limitlessready: 'Next hit deals 1.3× and ignores screens, resistances and positive defensive stages. Misses and blocks keep the charge.',
	shrineready: 'The next attack deals 50% more damage and bypasses accuracy, Substitute and positive defensive stages.',
	orbitshiftready: 'Next Ground or Psychic hit — Start or renew Wonder Room for 5 turns.',
	salvoready: 'Next Pulse or bullet hit — Lower the foe’s higher attacking stat by one stage and heal 1/8 HP.',
	formationready: 'Next Fighting or Steel hit — Set Reflect for 3 turns and clear the user’s Defense and Sp. Def drops.',
	kinshipready: 'Next Normal or Fighting hit — Heal the user and its active allies by 1/6 HP and clear their major status.',
	whiteoutready: 'Next Ice or Electric hit — Hail fills both charges. Set a 3-turn Aurora Veil in hail, otherwise start hail.',
	monsoonready: 'Next Water or Grass hit — Rain fills both charges. Heal the user and active allies by 1/5 HP in rain, otherwise start rain.',
	sandwallready: 'Next Ground or Bug hit — Sandstorm fills both charges. Set a 3-turn Reflect and heal 1/8 HP in sand, otherwise start sandstorm.',
	sunflareready: 'Next Fire or Dragon hit — Sun fills both charges. Burn the foe and heal 1/8 HP in sun, otherwise start sun.',
	rebootready: 'The next entry renews Laser Focus and Lock-On.',
	grudgeready: 'Next Ghost or Normal hit — A cursed foe fills both charges. Curse the foe or disable its last move if already cursed.',
	faultlineready: 'Next Ground, Dragon or slicing hit — Remove screens, lower Defense by one stage and heal 1/8 HP.',
	envyready: 'Void Volley restores 1/8 HP and steals one offensive stage. With no boost to steal, it lowers the higher offense.',
	knellready: 'Witch Moon blocks healing for three turns and heals its user by 1/8.',
	lanternready: 'Lantern Wake has 90 BP (180 vs. status), a 100% burn chance and heals ¼ HP on hit.',
	plasmacoreready: 'The next Fire or Electric attack gains 30% power. Heal 1/8 on hit. Charging resumes with the next attack.',
	bloodwakeready: 'At full charge, flinches fail. The next bite calls 5 turns of rain on hit. For 2 turns afterward, bites heal 1/4 of damage dealt to foes.',
	calderaready: 'Anchored and takes 25% less Water damage. A Fire or Ground hit calls 5 turns of sun and heals 1/8 HP. Physical attacks deal 25% less for 2 turns afterward.',
	mistready: 'The next Water or Dark hit clears negative stat stages.',
	bastionready: 'The next Grass or Fighting hit sets three turns of Reflect if absent.',
	wardready: 'The next Psychic hit heals the active team by 1/8 HP and sets Reflect for 3 turns if absent.',
	fractureready: 'The next Psychic hit breaks Light Screen and Aurora Veil and lowers both defenses by one stage after damage.',
	illomenready: 'The next bite, slice or Razor Wind applies Embargo for 2 turns and schedules a 60 BP Steel hit of the same category. A KO or existing delayed attack saves the charge. After release, skip the next turn before charging again.',
	forgeready: 'The next Fire or Fighting hit burns one foe. If already burned, it loses its screens and 1 Defense stage instead. Cooling then doubles Flame Body chances for one turn.',
	jetstreamready: 'Your next Flying or Dragon attack ignores screens. On damage, lower all foes’ Attack by 1 and start 2 turns of Tailwind if absent. Even during Tailwind, call Strong Winds for 6 turns on Mountain, Snowy Mountain or Volcanic Top, or 8 on Sky Field. Existing Tailwind keeps its timer. In Strong Winds, these attacks ignore defensive boosts.',
	seismicready: 'The next sound hit breaks screens and cuts damage from the next opposing attack by 25%, including all its hits.',
	ironpressureready: 'A Steel hit or surviving another attack at 1/4 HP or less heals 1/8 HP.',
	chorusready: 'Takes 20% less special damage. The next damaging sound move gains 25% power and heals the active team by 1/8 HP on hit.',
	hexpressure22: 'Your next special Fire, Psychic or Ghost hit heals 1/8 HP once. Each foe hit loses 1/8 HP this turn and next to Witchfire unless it switches.',
	canopyready: 'The next qualifying hit heals the most injured active teammate by 1/4.',
	footworkready: 'Damage a foe’s HP with a Fire or Fighting attack (physical or special) or any kick to heal 1/8 HP and reduce the next opposing physical hit by 35%.',
	leveeready: 'The next Water or Ground hit sets Mist and Mudbank for 3 turns. Mudbank halves one super-effective hit against your side.',
	lockjawready: 'Crush Bite traps the foe through the next turn.',
	shelterready: 'Mega Sol Cannon cures the active team and sets three-turn Reflect.',
	solarbrandready: 'Flare Cannon burns the foe. If already burned, heal 1/4 HP.',
	iaiready: 'Both cuts gain 50% power and heal 1/4 max HP on hit. Cresting Cut clears your hazards. Moonless Cut gains +1 priority.',
};

function rksTypeBadge(pokemon: Pokemon) {
	const change = pokemon.volatiles.typechange;
	if (pokemon.terastallized || change?.[2] !== 'rkssystem' || !change[1]) return '';
	const type = Dex.types.get(change[1]).name;
	if (!type || type === '???') return '';
	const rotating = familyField(pokemon) === 'newworldterrain';
	const icon = '<svg width="13" height="13" viewBox="0 0 16 16" aria-hidden="true" fill="none" ' +
		'stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
		'<path d="M2 7a6 6 0 0 1 10-3l1 1m0-3v3h-3M14 9a6 6 0 0 1-10 3l-1-1m0 3v-3h3"/></svg>';
	return pressureBadge('steel rks-type', icon + Dex.getTypeIcon(type), 'RKS System · ' + type,
		(rotating ? 'New World changes your type at the end of each turn. ' : '') +
		'Held Memories keep their effects.', false, '', true);
}

function immutableBadge(pokemon: Pokemon) {
	const battle = pokemon.side.battle;
	const slot = battle.sides.length > 2 ? 0 : pokemon.slot;
	const own = pokemon.side === battle.mySide ? battle.myPokemon?.[slot] : undefined;
	if (Object.values(pokemon.boosts).some(stage => !!stage)) return '';
	if (pokemon.hasKnownAbilityEffect('immutable' as ID, own)) {
		return pressureBadge('steel', '◈', 'Immutable', 'Takes 25% less attack damage and blocks critical hits and forced switches while all stat stages are zero. Divine Favor and Hollow Hero bypass the damage reduction.');
	}
	const guard = pokemon.hasKnownAbilityEffect('divinefavor' as ID, own) ? 'Divine Favor' :
		pokemon.hasKnownAbilityEffect('hollowhero' as ID, own) ? 'Hollow Hero' : '';
	if (!guard) return '';
	return pressureBadge('steel', '◈', guard, 'Takes 10% less opposing attack damage while all stat stages are zero. Immutable bypasses this guard.', false, '', true);
}

// Inline paths stay legible even when the system symbol font lacks a glyph.
const guardIcon = '<svg aria-hidden="true" width="12" height="12" viewBox="0 0 16 16">' +
	'<path fill="currentColor" d="M8 0 15 3v4q0 6-7 9Q1 13 1 7V3Z"/>' +
	'<path fill="white" d="M8 2v11Q3 11 3 7V4Z"/></svg>';
const waveIcon = '<svg aria-hidden="true" width="13" height="12" viewBox="0 0 16 16">' +
	'<path fill="currentColor" d="M0 11C6 11 4 1 11 1Q16 1 16 7C10 2 8 10 16 10Q12 15 8 12Q4 15 0 11Z"/></svg>';

function pressureBadge(
	theme: string, icon: string, label: string, help: string, ready = false, next = '', iconOnly = false
) {
	const escape = (text: string) => text.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
	return '<button type="button" class="pressure-badge has-tooltip pressure-' + theme + (ready ? ' pressure-ready' : '') +
		'" data-tooltip="pressure" data-ownheight="1" data-label="' + escape(label) + '" data-next="' + escape(next) +
		'" data-help="' + escape(help) + '" aria-label="' + escape([label, next, help].filter(Boolean).join(' ')) +
		'"><b aria-hidden="true">' + icon + '</b>' + (iconOnly ? '' : ' ' + escape(label)) + '</button> ';
}

function voiceBadge(state: Record<string, string>, doubles: boolean, world = false) {
	const heart = state.role === 'patchworkheart';
	const alone = state.alone === state.role;
	const pages = Number(state.pages);
	const ready = pages === 3;
	const quick = state.quick === '1';
	const label = (quick ? '+1 ' : '') + (pages < 0 ? 'Priority' : ready ? 'Ready' : pages + '/3');
	const lines: string[][] = [];
	if (world && pages >= 0) {
		lines.push(['New World', 'First faint adds two pages. First Reconstruction keeps one.']);
		lines.push(['Partner', heart ? 'Pick between two recorded attacks with Mimic.' :
			'With a living Heart, ignore the Speed penalty. Charged Hell’s Snipe ignores defensive boosts.']);
	}
	if (quick) lines.push(['Priority', 'Next attack gets +1 priority.']);
	if (alone) {
		lines.push(['Last companion', heart ? 'Inherited Sniper and Long Reach.' :
			'Repeated attacks deal 20% less.']);
	}
	if (pages >= 0) {
		if (!pages && state.opened !== '1') {
			lines.push(['Scorpion guard', 'Until the first page, a living Scorpion cuts damage to Heart by 25%, even from the bench.']);
		} else if (!alone || heart) {
			lines.push(['Memory', 'Repeats deal 20% less to Heart and 10% less to its active partner. Spending pages keeps this perk.']);
		}
		const now = ['Each faint adds a page.', 'Remember the last eligible attack on a faint.',
			'Take 10% less damage.', 'Take 10% less. Reconstruction is ready.'];
		lines.push(['Pages ' + pages + '/3', now[pages]]);
		if (ready) {
			lines.push(['Reconstruction', 'Next hit spends 3 pages and heals you by 1/8 HP. ' + (heart ?
				'+25% power, steal boosts and borrow the target’s ability for 3 turns.' :
				'Hell’s Snipe hits five times. Other attacks get an extra 30 BP shot.')]);
		} else {
			const next = ['Record an attack.', 'Take 10% less.', 'Reconstruction on your next hit.'];
			lines.push(['Next', next[pages]]);
		}
	}
	if (!heart) lines.push(['Critical hits', 'Razor Claw and Scope Lens replace the partner crit bonus.']);
	if (heart && state.stored && state.stored !== 'none') {
		const origin = state.origin && state.origin !== 'none' ? ' from ' + Dex.species.get(toID(state.origin)).name : '';
		lines.push(['Mimic', Dex.moves.get(toID(state.stored)).name + origin + ' (adaptive, STAB).']);
	}
	if (state.talent && state.talent !== 'none') {
		const until = Number(state.until);
		const talent = Dex.abilities.get(toID(state.talent)).name;
		lines.push(['Borrowed ability', talent + (until ? ' through turn ' + until : '')]);
	}
	if (pages >= 2) lines.push(['Guard', 'Only the strongest reduction from pages or repeats applies.']);
	if (doubles && pages >= 0 && !alone) {
		lines.push(['Together', 'Hit the same foe this turn. The second partner gets +1 crit stage.']);
	}
	const title = pages < 0 ? 'Crimson Scorpion' : 'Borrowed Voices · ' + (heart ? 'Heart' : 'Scorpion');
	const icon = '<svg width="12" height="11" viewBox="0 0 16 14" aria-hidden="true">' +
		'<path fill="none" stroke="currentColor" stroke-width="1.5" d="M8 3Q5 1 1 2v9q4-1 7 1 3-2 7-1V2Q11 1 8 3v9"/></svg>';
	return '<button type="button" class="pressure-badge has-tooltip pressure-mind' + (ready ? ' pressure-ready' : '') +
		'" data-tooltip="voices" data-ownheight="1" data-label="' + title + '" data-lines="' +
		BattleLog.escapeHTML(JSON.stringify(lines)) + '" aria-label="' +
		BattleLog.escapeHTML(title + ' ' + label + '. ' + lines.map(line => line.join(' ')).join(' ')) + '">' +
		icon + ' ' + BattleLog.escapeHTML(label) + '</button> ';
}

const revisionStages = ['revisionone', 'revisiontwo', 'revisionthree', 'revisionfour', 'perfectoutcome'];
const revisionPerks: Record<string, string> = {
	tomeofavarice: 'Steal the target’s positive stages.',
	endlesspursuit: 'Survive one lethal hit per battle.',
	hollowhero: 'Clear drops and raise the higher offense.',
	frozendevotion: 'Set Aurora Veil for four turns.',
	emptylibrary: 'Set Lucky Chant.',
	alchemistsight: 'Set Lucky Chant.',
	brokensanctuary: 'Clear hazards and set Mist for 5 turns. You and your ally take 25% less from the next attack within 2 turns.',
	witchscounsel: 'Set Safeguard and cure family status.',
};
function familyField(pokemon?: Pokemon) {
	const battle = pokemon?.side?.battle;
	return battle?.pseudoWeather?.map(state => battle.getTerrainId(state[0])).find(Boolean) || '';
}
const sanctuaryGuardHelp = 'Guarded. Take 25% less from the next opposing attack within 2 turns.';
function heroCounterHelp(priority: boolean) {
	return (priority ? 'A fallen member grants +1 priority on your next attack. ' : '') +
		'Counterattack with 30% more power and ignore offensive drops. On hit, clear them and earn 1 Revision. Survive another hit to recharge.';
}
function revisionBadge(stage: number, pokemon?: Pokemon) {
	const active = pokemon?.volatiles;
	const selected = toID(pokemon?.ability);
	const ability = revisionPerks[selected] ? selected :
		(pokemon?.getSpecies?.().passives || []).find(id => revisionPerks[id]) || selected;
	const greed = ability === 'tomeofavarice' && pokemon?.getSpecies().id === 'sableyemega';
	const payoff = 'your hit gains 25% power through screens and defensive boosts. Active members heal ¼ and clear drops.';
	const extra = [];
	const counter = active?.heropriority ? 'Priority +1' : active?.heroanswer ? 'Counter' : '';
	if (counter) extra.push(heroCounterHelp(!!active?.heropriority));
	if (active?.sanctuaryguard) extra.push(sanctuaryGuardHelp);
	else if (active?.paradiseguard) extra.push('Guarded. Take 20% less from the next attack.');
	if (active?.revisiontoll) extra.push('PP +1 ready. The next opposing attack on a member costs 1 extra PP for the whole move. Does not stack with Pressure.');
	if (greed) extra.push('Greed Gospel drains 2 PP per recorded move once per entry.');
	if (greed && stage === 4) extra.push('Greed Gospel can already spend these Revisions.');
	if (greed && stage === 5) extra.push('Can spend all five to survive a lethal hit once per battle.');
	const ready = stage === 5;
	const next = ready ? 'Perfect Outcome' : stage < 3 ? 'At 3 — guard the family.' : 'At 5 — Perfect Outcome.';
	const help = ['Hollow Paradise shares Revisions. A fallen member adds one.',
		'At 3, take 10% less damage and block opposing stat drops.', ...extra];
	const field = familyField(pokemon);
	if (field === 'newworldterrain') help.push('First payoff here clears drops and keeps three instead.');
	if (field === 'starlightarenaterrain') help.push('Swap paths to clear one drop. First weakness hit earns one extra.');
	help.push((ready ? 'At full charge, ' : 'At 5/5, ') + payoff, 'Keep two Revisions. Arm one extra PP cost for the next enemy attack on a member.', revisionPerks[ability] || '');
	const icon = active?.sanctuaryguard || active?.paradiseguard ? '⬟' : '✎';
	const label = ready ? 'Perfect Outcome' : (stage >= 3 ? 'Guard ' : 'Revisions ') + stage + '/5';
	const suffix = (counter ? ' · ' + counter : '') + (active?.revisiontoll ? ' · PP+1' : '');
	return pressureBadge('mind', icon, label + suffix, help.join(' ').trim(), ready, next);
}
const smileInheritance: Record<string, string> = {
	pride: '30% burn chance', smile: '+1 crit stage', tamer: 'All foes Hunted',
	merchant: 'First hit on each oiled foe +25%', healer: 'Recover 1/16 each turn', oracle: 'Repeats deal 30% less',
};
const courtPurge: Record<string, string> = {
	king: 'Hit a mark to clear its positive stat changes.',
	azure: 'Slice a marked foe to ignore screens and positive defensive stages.',
	shadow: 'Hit a marked foe to disable its last attack.',
	ice: 'Hit a marked foe to inflict frostbite.',
	attendant: 'Hit a marked foe to heal active Court members by 1/4.',
};
function techniqueBadge(state: Record<string, string>) {
	const joint = state.joint === '1';
	if (state.kind === 'curses') {
		const ready = state.count === state.cap;
		const label = ready ? (joint ? 'Unbound' : 'Uzumaki') : 'Curses ' + state.count + '/' + state.cap;
		const help = 'Faints and Disables add 1 curse. Direct KOs add 2. ' +
			'At 2 or more, take 15% less damage.' +
			(state.paired === '1' ? ' Limitless charges and shields add 1 curse.' : '');
		return pressureBadge('mind', '◉', label, help, ready, 'Shadow Ball or Dark Pulse at full charge. ' +
			(joint ? '165 BP, drains 25%, bypasses abilities and restores Infinity. Shares one use with Hollow Purple.' :
				'145 BP Ghost/Dark, clears boosts and drains 25%.'));
	}
	const shield = state.shield !== '1' ? 'Infinity spent. ' : state.paired === '1' ?
		'Infinity cuts one hit by 60% and can shield a partner from a lethal attack. ' : 'Infinity halves one attack. ';
	return pressureBadge('mind', '∞', joint ? 'Hollow Purple' : 'Limitless',
		shield + (state.honoured === '1' ? 'Partner bonus used. ' : '') +
		(joint ? 'Next hit deals 1.75×, pierces Substitute and clears screens. Shares one use with Unbound.' :
			'Land physical and special hits for a 1.3× hit. Misses and blocks keep the charge.'), joint || state.shield === '1', '', true);
}

function courtBadge(state: Record<string, string>, field = '') {
	const live = String(state.live || '').split(',');
	const n = Math.max(0, Math.min(4, Math.floor(Number(state.points) || 0)));
	const loyalty = live.includes('king') && live.some(r => r !== 'king');
	if (state.role === 'captive') {
		const extra = Number(state.mercy) || 0;
		const final = state.final === '1';
		const title = final ? 'Final Mercy' : 'Last Colour';
		const details = ['Wind attacks bypass screens and Substitute.'];
		if (live.includes('king')) {
			details.push('Heal 1/16 each turn. Severing Gale has 100 power against marks. ' +
				'Wind hits lower a marked foe’s stronger offense once per turn.');
		}
		if (loyalty) {
			details.push('Loyalty ' + n + '/4. Purge gains 25% power and lowers both offenses by 1 on a marked foe.');
		}
		if (state.shield === '1') details.push('The next hit against the Court deals 25% less damage.');
		if (extra) {
			details.push('Next damaging wind gains ' + extra + '% power' +
				(final ? ' and ignores defensive boosts.' : '.'));
		}
		if (live.includes('king')) details.push('When the King falls, one Last Colour user heals ¼ and raises its higher offense.');
		return pressureBadge('shadow', '✦', title + (loyalty ? ' ' + n + '/4' : extra ? ' +' + extra + '%' : ''),
			details.join(' '), !!extra || n === 4);
	}
	const shield = state.shield === '1';
	if (state.last === '1') {
		return pressureBadge('shadow', '♛', 'Last King',
			'Colourless End has 105 power and ignores screens and defensive boosts.', true);
	}
	const relay = state.relay === '1';
	const label = loyalty ? (n === 4 ? 'Purge ready' : 'Loyalty ' + n + '/4') :
		relay ? 'Split Second' : 'Ice guard';
	const help = [];
	if (field === 'chessboardterrain') {
		help.push('King overrides other roles. Full Court starts at 2 Loyalty. First Purge traps.');
		if (state.role === 'ice') help.push('First Ice hit on a mark lowers Speed.');
		if (state.role === 'attendant') help.push('Saving the King costs 1/8 HP.');
		if (state.role === 'shadow') help.push('Shadow Passage protects replacements from hazards.');
	}
	if (relay) {
		const signature = state.role === 'azure' ? 'Azure Sever' : 'Shadow Passage';
		help.push('Split Second grants +1 priority on the next ' + signature +
			' from the turn after the partner hits. Once per battle. Survives switching.');
	}
	if (shield) help.push('The next hit against the Court deals 25% less damage.');
	if (state.role === 'king') {
		if (live.includes('azure')) help.push('Azure Flash grants 15% power.');
		if (live.includes('shadow')) help.push('Shadow Retainer reduces damage by 15%.');
		if (live.includes('ice')) help.push('Immune to status and hail.');
		if (live.includes('attendant')) help.push('Heal 1/16 each turn. Once, the Attendant cuts a lethal hit by 25%.');
		if (live.includes('captive')) help.push('Last Colour blocks opposing Attack and Sp. Atk drops.');
		if (live.includes('ice') && live.includes('attendant') && (live.includes('azure') || live.includes('shadow'))) {
			help.push('Full Court grants Prankster.');
		}
	}
	if (n >= 2) help.push('Marked foes deal 10% less to the Court.');
	else if (state.role === 'king') help.push('Marked foes deal 10% less to the King.');
	if (n === 4) help.push('Purge gains 25% power against one marked foe.');
	if (loyalty && n < 4) {
		help.push('New mark +1. Hit a mark for +1 per member each turn. Protect or heal an ally for +1 per turn. ' +
			'A fallen member adds 1.');
	}
	const next = ['Build Loyalty.', 'Marked foes deal 10% less.', 'At 3, one more point readies Purge.',
		'Ready Purge.', courtPurge[state.role]];
	return pressureBadge('shadow', n === 4 ? '♛' : state.role === 'azure' ? '⚔' : '♟', label + (relay && loyalty ? ' +1' : ''), help.join(' '),
		n === 4 || shield || relay, loyalty ? next[n] : '');
}

const smileNext = ['Heal all members by ⅛.', 'Take 10% less from marked foes.',
	'At 3, one more point ignites the fire.', 'Ignite The Great Fire.'];
function smileBadge(state: Record<string, string>) {
	const n = Math.max(0, Math.min(4, Math.floor(Number(state.count) || 0)));
	const turns = Math.max(0, Math.floor(Number(state.turns) || 0));
	const last = state.last === '1';
	const wish = state.critwish === '1' || state.powerwish === '1';
	const full = state.full === '1';
	const spent = !turns && state.spent === '1';
	const label = turns ? 'Great Fire · ' + turns + 'T' : spent ? 'Fire spent' :
		full ? 'Obsession ' + n + '/4' : n >= 2 ? 'Smile Guard' : 'Fallen Smile ' + n + '/2';
	const lines = [state.wishused === '1' ? 'Last Wish spent.' : 'One Last Wish per team when a role is lost.'];
	if (full && !spent && !turns) lines.push('Ignites Forest, Grassy, Superheated and Garden 3+ unless protected.');
	if (state.critwish === '1') lines.push('Last Wish: the next family hit is a critical hit.');
	if (state.powerwish === '1') lines.push('Last Wish: the next family hit deals 30% more damage.');
	if (last) lines.push('Last Smile triggered. Cured status, healed half and raised the higher offense.');
	if (turns) {
		lines.push('Family hits deal 20% more. Foes lose 1/16 each turn. Burned foes cannot heal. Hunted foes cannot boost.');
		lines.push((state.roles || '').split(',').filter(key => Object.prototype.hasOwnProperty.call(smileInheritance, key))
			.map(key => smileInheritance[key]).join(' · '));
	} else if (spent) {
		lines.push('This team has used its one shared Great Fire.');
	} else {
		if (full || n < 2) {
			lines.push('First hit per member each turn +1. Another role hitting the same foe this turn or next adds 1 per turn. A loss adds 2.');
		}
		lines.push(full ? 'All six roles. At 4, start Great Fire for 5 turns once per team.' :
			'Shared Great Fire requires all six different roles.');
	}
	if (n >= 2) {
		lines.push('Burned, Hunted or oiled foes deal 10% less.');
	}
	return pressureBadge('forge', wish ? '&#10022;' : turns ? '♨' : '♦', label, lines.join(' '), !!turns || wish,
		!turns && !spent && n < (full ? 4 : 2) ? 'Next — ' + smileNext[n] : 'Fallen Smile');
}

const greatFireHelp = 'For 3 turns, Fallen Smile deals 20% more. Burned foes cannot heal. Hunted foes cannot boost. ' +
	'The fire persists through switches and KOs. ';

/** Replays carry only the phase and percentages. Never infer hidden HP or ability information. */
function raidBadge(state: Record<string, string>, ffa: boolean) {
	const meterValue = (key: string, max: number) => Math.max(0, Math.min(max, Math.floor(Number(state[key]) || 0)));
	const turns = meterValue('turns', 3);
	const rest = meterValue('rest', 3);
	const charge = meterValue('charge', 3);
	const rage = meterValue('rage', 2);
	const shield = meterValue('shield', 100);
	const role = state.role;
	const active = !!turns;
	const enraged = rage === 2;
	const icons = {
		ravager: 'M2 1l5 2-4 11H1L4 5zM8 2l4 1-5 12H5l4-10zM13 3l3 1-6 10H9z',
		titan: 'M8 0L1 3v4c0 4 3 7 7 9 4-2 7-5 7-9V3zm0 3 4 2v2c0 2-1 4-4 6z',
		overlord: 'M0 3l5 3 3-5 3 5 5-3-2 9H2zm3 10h10v2H3z',
	};
	if (role !== 'ravager' && role !== 'titan' && role !== 'overlord') return '';
	const name = {ravager: 'Ravager', titan: 'Titan', overlord: 'Overlord'}[role];
	const phase = {ravager: 'Rampage', titan: 'Fortress', overlord: 'Dominion'}[role];
	const final = {ravager: 'Cataclysm', titan: 'Last Bastion', overlord: 'Absolute Dominion'}[role];
	const trait = {
		ravager: 'First damaging attack each turn ignores marked foes’ positive defenses and gains 10% power if it is your signature. Attackers stay marked through next turn.',
		titan: (meterValue('guard', 1) ? 'First super-effective attack this battle deals 10% less.' : 'Guard spent for this battle.') +
			' During Fortress or Last Bastion, heal 1/32 HP at turn end if two or more foes damaged your HP.',
		overlord: 'Secondary chances up to 50% are multiplied by 1.2. Inflicting a major status heals 1/32 HP once per turn.',
	}[role];
	const effect = {
		ravager: 'First damaging attack each turn deals 10% more (20% for your signature) and heals 1/16 HP on a KO.',
		titan: 'Gain a barrier worth 6.25% of max HP. It blocks opposing stat drops until broken.',
		overlord: 'Clear enemy screens. Statused foes deal 10% less. Your signature lowers one foe’s higher offense once per awakening.',
	}[role];
	const enrage = {
		ravager: 'First damaging attack each turn deals 20% more and bypasses screens. Clears a marked foe’s boosts once per enrage.',
		titan: 'Barrier rises to 10% of max HP. Clear status and harmful effects.',
		overlord: 'Clear enemy Attack and Sp. Atk boosts. Statused foes deal 15% less instead. The first signature hit blocks healing for two turns.',
	}[role];
	const label = active ? (enraged ? final : phase) : name;
	const meter = active ? turns + 'T' : rest ? 'Rest ' + rest + 'T' : charge + '/3';
	const status = active ? turns + (turns === 1 ? ' turn' : ' turns') + ' left including this turn. Then rest for 3 turns.' :
		rest ? 'Charging resumes after ' + rest + (rest === 1 ? ' turn.' : ' turns.') :
		'Gain 1 per enemy attack that damages HP or foe hit by your signature. At 3, awaken for 3 turns. Charges survive switches.';
	const lines = [
		[active ? name : rest ? 'Recovery' : 'Charge', status],
		['Trait', trait],
		[phase, effect],
		[final, (rage === 0 ? 'Once, survive a hit at half HP or less to clear stat drops and awaken. ' :
			enraged ? 'Active. ' : 'Already used. ') + enrage],
	];
	if (ffa) lines.push(['Raid Resistance', 'The second and third attackers deal 20% and 35% less each turn. Z-Moves bypass this. Only the stronger of this and Crossfire applies.']);
	if (shield) lines.unshift(['Barrier', shield + '% remaining. Damage beyond the barrier reaches HP.']);
	const title = label + ' · ' + meter;
	const icon = '<svg width="12" height="12" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="' +
		icons[role] + '"/></svg>';
	const pips = active || rest ? '' : '<i aria-hidden="true">' + [1, 2, 3].map(i =>
		'<em class="' + (i <= charge ? 'lit' : '') + '"></em>').join('') + '</i>';
	const barrier = shield ? '<span class="raid-barrier has-tooltip" tabindex="0" data-tooltip="pressure" ' +
		'data-label="Raid Barrier · ' + shield + '%" data-help="Absorbs direct damage before HP and blocks enemy stat drops. ' +
		'Behemoth Blade, Behemoth Bash and Dynamax Cannon deal double damage."><i style="width:' + shield + '%"></i></span>' : '';
	return barrier + '<button type="button" class="pressure-badge raid-badge has-tooltip raid-' + role +
		(active ? ' is-active' : '') + (enraged ? ' is-enraged' : '') + (rest ? ' is-resting' : '') +
		'" data-ownheight="1" data-tooltip="raid" data-label="' + title +
		'" data-lines="' + BattleLog.escapeHTML(JSON.stringify(lines)) + '" aria-label="' +
		BattleLog.escapeHTML(title + '. ' + lines.map(line => line.join(' ')).join(' ')) + '">' +
		icon + label + pips + '<strong>' + meter + '</strong></button> ';
}

function projectionBadge(frames: number) {
	return pressureBadge('plasma', '»', frames + '/24',
		'Frame Perfect grants +' + frames + '% damage and +' + (2 * frames) + '% Speed from next turn. ' +
		'Status moves, losing an action or switching reset the sequence.', frames === 24,
		frames === 24 ? 'A contact hit on a surviving foe halves its Speed. The next opposing hit shatters the frame for 25% more damage.' :
			'Gain 4 frames per foe hit and 4 more once per move if faster. Reach 24 to ready Freeze Frame.');
}

export class PokemonSprite extends Sprite {
	// HTML strings are constructed from this table and stored back in it to cache them
	protected static statusTable: {[id: string]: [string, 'good' | 'bad' | 'neutral'] | null | string} = {
		raidmark: pressureBadge('ravager', '◆', 'Marked', 'Through next turn, the Ravager’s first damaging attack each turn ignores your positive defensive stages.'),
		sirenswrath: pressureBadge('tide', waveIcon, 'Siren’s Wrath',
			'Take 25% less from the next opposing attack before you move. Frozen Aura gives 30% instead. ' +
			'Water Surface, Underwater, Midnight Zone, Murkwater Surface and Icy give 35% instead.'),
		snarevine: pressureBadge('leaf', '⚓', 'Snare Vine', 'Trapped through the next turn. Ends early if the attacker leaves.'),
		motherguard: pressureBadge('steel', guardIcon, 'Mother Guard', 'Blocks damage from moves.'),
		roaroftime: pressureBadge('mind', '◷', 'Roar of Time', 'A delayed strike was queued against the target’s position.'),
		solarpledge: ['Solar ready', 'good'],
		lunarpledge: ['Lunar shield', 'good'],
		sirensveil:
			pressureBadge('tide', waveIcon, 'Siren’s Veil', 'Veil ready: 1.3x power on all hits of the next damaging move. ' +
				'Spent even on miss or protection. Status moves retain it. Does not stack. Clears on switching.', true),
		// Exact protocol state emitted by Corrosive Strike; independent of the Corrosion ability.
		corrosion:
			'<span class="effect-guard effect-corrosive" title="Corrosive Strike: loses 1/16 maximum HP at the end of each turn. Does not stack. Ends on switching; separate from poison." aria-label="Corrosive: residual damage until switching">Corrosive</span> ',
	 glacialheartice:
		'<span class="good" title="Glacial Heart: prepared Ice attacks ignore positive defensive stages for the whole move. Successful opposing HP damage prepares Dragon afterward. Inactive while the ability is suppressed; clears on switching.">Ice ready</span> ',
	 artilleryreload:
		'<span class="good" title="Heavy Artillery: Counter Battery grants Loaded and Full Output on the first super-effective hit Mega Clawitzer survives each entry. Loaded contributes +1 effective Defense and Sp. Def stage. Any damaging attack changes it to Fired (-1). Separate from ordinary boosts, capped at +/-6; inactive under suppression. Switching or stat resets clear it.">Loaded: Def/SpD +1</span> ',
	 artilleryfired:
		'<span class="bad" title="Heavy Artillery: Fired contributes -1 effective Defense and Sp. Def stage. An idle turn changes it to Loaded (+1). Once per entry, surviving a super-effective hit also loads Mega Clawitzer and readies Full Output. Never stacks or changes ordinary boosts; capped at +/-6 and inactive under suppression. Switching or stat resets clear it.">Fired: Def/SpD -1</span> ',
	 glacialheartdragon:
		'<span class="good" title="Glacial Heart: prepared Dragon attacks ignore positive defensive stages for the whole move. Successful opposing HP damage prepares Ice afterward. Inactive while the ability is suppressed; clears on switching.">Dragon ready</span> ',
		triplearrows: null, // Retain the critical-hit layers internally, without the startup label.
		formechange: null,
		typechange: null,
		typeadd: null,
		dynamax: ['Dynamaxed', 'good'],
		trapped: null, // linked volatiles are not implemented yet
		throatchop: ['Throat Chop', 'bad'],
		opencage:
			'<span class="good" title="Open Cage: can escape trapping through the end of the turn after the song. Ends on switching.">Free to switch</span> ',
		exposed:
			'<span class="bad" title="Breaking News: the reporter and nearby allies ignore positive defensive stages. The reporter’s Psychic/Fairy attacks gain 25% power. Lasts through the following turn.">Exposed</span> ',
		rememberedflame:
			'<span class="good" title="Remembered Flame: next Fire attack gains 30% power. Expires after the following turn; spent even on a miss or block.">Fire ready</span> ',
		stormcharge:
			'<span class="good" title="Next Electric attack gains 50% power. Charged Wild Charge is adaptive and recoil-free. Spent on damage to a foe or Substitute.">Electric ready</span> ',
		crossguard: ['Crossguard', 'good'],
		engarde: ['En Garde', 'good'],
		riposteready: ['Riposte Ready', 'good'],
		meridianseal: ['Meridian Seal', 'bad'],
		confusion: ['Confused', 'bad'],
		jackpot:
			'<span class="good" title="Jackpot: 20% less attack damage; heals 1/4 HP and clears harmful conditions each turn. Lasts four turns, including activation.">Jackpot</span> ',
		healblock: ['Heal Block', 'bad'],
		yawn: ['Drowsy', 'bad'],
		relicarmoractive: null, // Only field-based Rock-weakness protection needs a condition badge.
		relicarmorfield:
			'<button type="button" class="relic-armor-badge relic-armor-field has-tooltip" data-tooltip="relicarmor|field" data-ownheight="1" aria-label="Relic Armor: field protection active; tap for details">' +
			guardIcon + ' Relic</button> ',
		cocoonactive:
			'<span class="ability-active ability-active-cocoon" title="Cocoon intact: blocks one damaging move, status and secondary effects" aria-label="Cocoon intact">Cocoon</span> ',
		blazeactive:
			'<span class="ability-active ability-active-blaze has-tooltip" tabindex="0" data-tooltip="pressure" data-label="Blaze" data-help="Fire attacks deal 50% more damage while Blaze is active." title="Blaze active" aria-label="Blaze active">Blaze</span> ',
		torrentactive:
			'<span class="ability-active ability-active-torrent has-tooltip" tabindex="0" data-tooltip="pressure" data-label="Torrent" data-help="Water attacks deal 50% more damage while Torrent is active." title="Torrent active" aria-label="Torrent active">Torrent</span> ',
		overgrowactive:
			'<span class="ability-active ability-active-overgrow has-tooltip" tabindex="0" data-tooltip="pressure" data-label="Overgrow" data-help="Grass attacks gain 50% power, rising to 80% at Garden stage 4 and 100% at stage 5." title="Overgrow active" aria-label="Overgrow active">Overgrow</span> ',
		shadowforceguard:
			'<span class="effect-guard" title="Shadow Force Guard: takes 25% less damage for 2 turns." aria-label="Shadow Force Guard: takes 25% less damage for 2 turns">Shadow Guard</span> ',
		skycharged:
			'<span class="effect-guard" title="Sky-Charged: prevents Speed drops; charged Sky Attack ignores evasion, screens and Substitute." aria-label="Sky-Charged: prevents Speed drops; charged Sky Attack ignores evasion, screens and Substitute">Sky-Charged</span> ',
		flashfire: ['Fire Boost', 'good'],
		apocalypticflame:
			'<button type="button" class="effect-guard flame-mark has-tooltip" data-tooltip="apocalypticflame" data-ownheight="1" aria-label="Apocalyptic Flame mark details"><i class="fa fa-fire" aria-hidden="true"></i> Flame Mark</button> ',
		imprison: ['Imprisoning foe', 'good'],
		autotomize: ['Lightened', 'neutral'],
		miracleeye: ['Miracle Eye', 'bad'],
		foresight: ['Foresight', 'bad'],
		telekinesis: ['Telekinesis', 'neutral'],
		transform: ['Transformed', 'neutral'],
		powertrick: ['Power Trick', 'neutral'],
		curse: ['Cursed ↓HP', 'bad'],
		nightmare: ['Nightmare', 'bad'],
		attract: ['Infatuation', 'bad'],
		voidcrossingcurse: ['Cursed: next attack &times;0.8', 'bad'],
		torment: ['Torment', 'bad'],
		taunt: ['Taunt', 'bad'],
		disable: ['Disable', 'bad'],
		embargo: ['Embargo', 'bad'],
		ingrain: ['Ingrain', 'good'],
		aquaring: ['Aqua Ring', 'good'],
		stockpile1: ['Stockpile', 'good'],
		stockpile2: ['Stockpile&times;2', 'good'],
		stockpile3: ['Stockpile&times;3', 'good'],
		perish0: ['Perish now', 'bad'],
		perish1: ['Perish next turn', 'bad'],
		perish2: ['Perish in 2', 'bad'],
		perish3: ['Perish in 3', 'bad'],
		airballoon: ['Balloon', 'good'],
		leechseed: ['Leech Seed', 'bad'],
		encore: ['Encore', 'bad'],
		mustrecharge: ['Must recharge', 'bad'],
		bide: ['Bide', 'good'],
		magnetrise: ['Magnet Rise', 'good'],
		smackdown: ['Smack Down', 'bad'],
		focusenergy: ['Critical Hit Boost', 'good'],
		dragoncheer: ['Critical Hit Boost', 'good'],
		slowstart: ['Slow Start', 'bad'],
		ejecting: ['Ejecting', 'good'],
		protosynthesisatk: ['Protosynthesis: Atk', 'good'],
		protosynthesisdef: ['Protosynthesis: Def', 'good'],
		protosynthesisspa: ['Protosynthesis: SpA', 'good'],
		protosynthesisspd: ['Protosynthesis: SpD', 'good'],
		protosynthesisspe: ['Protosynthesis: Spe', 'good'],
		quarkdriveatk: ['Quark Drive: Atk', 'good'],
		quarkdrivedef: ['Quark Drive: Def', 'good'],
		quarkdrivespa: ['Quark Drive: SpA', 'good'],
		quarkdrivespd: ['Quark Drive: SpD', 'good'],
		quarkdrivespe: ['Quark Drive: Spe', 'good'],
		fallen1: ['Fallen: 1', 'good'],
		fallen2: ['Fallen: 2', 'good'],
		fallen3: ['Fallen: 3', 'good'],
		fallen4: ['Fallen: 4', 'good'],
		fallen5: ['Fallen: 5', 'good'],
		noretreat: ['No Retreat', 'bad'],
		octolock: ['Octolock', 'bad'],
		tarshot: ['Tar Shot', 'bad'],
		saltcure: ['Salt Cure', 'bad'],
		syrupbomb: ['Syrupy', 'bad'],
		doomdesire: null,
		futuresight: null,
		writtenfate: null,
		nostraswish: null, // Older logs placed the delayed attack on the caster.
		wish: null,
		mimic: ['Mimic', 'good'],
		watersport: ['Water Sport', 'good'],
		mudsport: ['Mud Sport', 'good'],
		substitute: null,
		// sub graphics are handled elsewhere, see Battle.Sprite.animSub()
		uproar: ['Uproar', 'neutral'],
		rage: ['Rage', 'neutral'],
		roost: ['Landed', 'neutral'],
		protect: ['Protect', 'good'],
		quickguard: ['Quick Guard', 'good'],
		wideguard: ['Wide Guard', 'good'],
		craftyshield: ['Crafty Shield', 'good'],
		matblock: ['Mat Block', 'good'],
		maxguard: ['Max Guard', 'good'],
		helpinghand: ['Helping Hand', 'good'],
		magiccoat: ['Magic Coat', 'good'],
		destinybond: ['Destiny Bond', 'good'],
		snatch: ['Snatch', 'good'],
		grudge: ['Grudge', 'good'],
		charge: ['Charge', 'good'],
		endure: ['Endure', 'good'],
		focuspunch: ['Focusing', 'neutral'],
		shelltrap: ['Trap set', 'neutral'],
		powder: ['Powder', 'bad'],
		electrify: ['Electrify', 'bad'],
		glaiverush: ['Glaive Rush', 'bad'],
		ragepowder: ['Rage Powder', 'good'],
		followme: ['Follow Me', 'good'],
		instruct: ['Instruct', 'neutral'],
		beakblast: ['Beak Blast', 'neutral'],
		rivalmalice: '<span class="good" title="Speed is multiplied by 1.5 while a poisoned opponent is active.">Rival Malice · 1.5× Spe</span> ',
		tempestcharge: pressureBadge('plasma', 'ϟ', 'Tempest 1/2',
			pressurePayoffs.tempestready, false, 'Land another Electric or Dragon hit to trigger the storm.'),
		sanctuarycharge: pressureBadge('mind', '✦', 'Sanctuary 1/2',
			'Damage one more foe to ready Holy Field. Each foe counts once per attack. Switching keeps charges.', false, 'Ready Holy Field'),
		sanctuaryready: pressureBadge('mind', '✦', 'Sanctuary ready',
			'Your next damaging hit sets Holy Field for 5 turns. Protected fields leave the charge ready.', true),
		stormfangcharge: pressureBadge('plasma', 'ϟ', 'Stormfang 1/2',
			pressurePayoffs.stormfangready, false, 'Land another Electric attack to get ready.'),
		stormfangready: pressureBadge('plasma', 'ϟ', 'Stormfang ready', pressurePayoffs.stormfangready, true),
		daybreakcharge: pressureBadge('forge', '\u2600', 'Daybreak 1/2',
			pressurePayoffs.daybreakready, false, 'One charge per foe hit by Fire or Bug moves. Switching saves charges.'),
		daybreakready: pressureBadge('forge', '\u2600', 'Daybreak ready', pressurePayoffs.daybreakready, true),
		suncrestcharge: pressureBadge('forge', '☀', 'Suncrest 1/2',
			pressurePayoffs.suncrestready, false, 'Land another Fire or Flying hit. Switching saves charges.'),
		suncrestready: pressureBadge('forge', '☀', 'Suncrest ready', pressurePayoffs.suncrestready, true),
		breachcharge: pressureBadge('tide', '◎', 'Breach 1/2',
			pressurePayoffs.breachready, false, 'Land another Water, pulse or bullet hit. Switching saves charges.'),
		breachready: pressureBadge('tide', '◎', 'Breach ready', pressurePayoffs.breachready, true),
		wildbloomcharge: pressureBadge('leaf', '✿', 'Wild Bloom 1/2',
			pressurePayoffs.wildbloomready, false, 'Land another Grass or Poison hit. Switching saves charges.'),
		wildbloomready: pressureBadge('leaf', '✿', 'Wild Bloom ready', pressurePayoffs.wildbloomready, true),
		icecrowncharge: pressureBadge('steel', '❄', 'Ice Crown 1/2',
			pressurePayoffs.icecrownready, false, 'Land another Water, Steel or Ice hit. Switching saves charges.'),
		icecrownready: pressureBadge('steel', '❄', 'Ice Crown ready', pressurePayoffs.icecrownready, true),
		tidecrowncharge: pressureBadge('tide', '♛', 'Tide Crown 1/2',
			pressurePayoffs.tidecrownready, false, 'Land another Water, Steel or Flying hit. Switching saves charges.'),
		tidecrownready: pressureBadge('tide', '♛', 'Tide Crown ready', pressurePayoffs.tidecrownready, true),
		bedrockcharge: pressureBadge('steel', '⬟', 'Bedrock 1/2',
			pressurePayoffs.bedrockready, false, 'Land another Ground or Steel hit. Switching saves charges.'),
		bedrockready: pressureBadge('steel', '⬟', 'Bedrock ready', pressurePayoffs.bedrockready, true),
		fevercharge: pressureBadge('forge', '♨', 'Fever 1/2',
			pressurePayoffs.feverready, false, 'Land another Fire or Poison hit. Switching saves charges.'),
		feverready: pressureBadge('forge', '♨', 'Fever ready', pressurePayoffs.feverready, true),
		pincerguard: pressureBadge('shadow', '◆', 'Carapace', 'Take 25% less damage from the next enemy attack.'),
		webguard: pressureBadge('steel', '◆', 'Web Guard', 'Take 25% less damage from the next enemy attack before setting Sticky Web.'),
		winterguard: pressureBadge('steel', '◆', 'Winter Guard', 'Take 25% less damage from the next enemy attack.'),
		toxicguard: pressureBadge('shadow', '◆', 'Toxic Guard', 'Take 20% less damage from the next enemy attack.'),
		pincercharge: pressureBadge('shadow', '✧', 'Pincer 1/2',
			pressurePayoffs.pincerready, false, 'Land another Dark, Poison, Bug or biting hit. Switching saves charges.'),
		pincerready: pressureBadge('shadow', '✧', 'Pincer ready', pressurePayoffs.pincerready, true),
		kiaicharge: pressureBadge('forge', '✦', 'Kiai 1/2',
			pressurePayoffs.kiaiready, false, 'One more Fighting or punching hit readies Kiai. Switching saves progress.'),
		kiaiready: pressureBadge('forge', '✦', 'Kiai ready', pressurePayoffs.kiaiready, true),
		// Replay support for the retired second G-Max Machamp meter.
		titanchicharge: pressureBadge('forge', '✦', 'Titan Chi 1/2',
			pressurePayoffs.titanchiready, false, 'Land another Fighting or punching hit. Switching saves charges.'),
		titanchiready: pressureBadge('forge', '✦', 'Titan Chi ready', pressurePayoffs.titanchiready, true),
		dynamocharge: pressureBadge('plasma', 'ϟ', 'Dynamo 1/2',
			pressurePayoffs.dynamoready, false, 'Land another Electric or Fighting hit. Switching saves charges.'),
		dynamoready: pressureBadge('plasma', 'ϟ', 'Dynamo ready', pressurePayoffs.dynamoready, true),
		furnacecharge: pressureBadge('forge', '♨', 'Furnace 1/2',
			pressurePayoffs.furnaceready, false, 'Land another Fire or Fighting hit. Switching saves charges.'),
		furnaceready: pressureBadge('forge', '♨', 'Furnace ready', pressurePayoffs.furnaceready, true),
		siegecharge: pressureBadge('shadow', '♚', 'Siege 1/2',
			pressurePayoffs.siegeready, false, 'Land another Poison or Ground hit. Switching saves charges.'),
		siegeready: pressureBadge('shadow', '♚', 'Siege ready', pressurePayoffs.siegeready, true),
		regencycharge: pressureBadge('mind', '♛', 'Regency 1/2',
			pressurePayoffs.regencyready, false, 'Land another Poison or Ground hit. Switching saves charges.'),
		regencyready: pressureBadge('mind', '♛', 'Regency ready', pressurePayoffs.regencyready, true),
		iceaegis: pressureBadge('tide', '◇', 'Ice Aegis',
			'The first enemy hit this entry deals 25% less damage. Later hits from frostbitten foes deal 15% less.', true),
		courtmark: pressureBadge('shadow', '◆', 'Marked', 'The opposing Court can build Loyalty and spend Purge against this Pokémon. Switching keeps the mark.'),
		shadowclone: pressureBadge('shadow', '◇', 'Shadow Clone', 'Take 25% less damage from the next attack. Switching clears this shield.'),
		colourlessend: pressureBadge('shadow', '♛', 'Mold Breaker', 'The last King ignores abilities for three turns or until switching.', true),
		glaciationone: pressureBadge('tide', '❄', 'Glaciation 1/3', pressurePayoffs.glaciation, false,
			'Ice or Fairy hits count per foe. Court allies reaching half HP also charge once. Inflicting frostbite adds one charge per turn. Switching saves progress.'),
		glaciationtwo: pressureBadge('tide', '❄', 'Glaciation 2/3', pressurePayoffs.glaciation, false,
			'One more Ice or Fairy hit or inflicting frostbite awakens Puck. Switching saves progress.'),
		beastoftheend: pressureBadge('tide', '❄', 'Beast of the End',
			'For 3 turns or until switching, Ice gains 25% power and ignores Ice’s resistance. Special hits deal 20% less. Court allies avoid hail damage.', true),
		harmonytwo: pressureBadge('shadow', '✦', 'Harmony 2/6', pressurePayoffs.rainbowsword, false,
			'Damage a foe with a different type to clear Attack and Sp. Atk drops. Switching saves progress.'),
		harmonyfour: pressureBadge('shadow', '✦', 'Harmony 4/6', pressurePayoffs.rainbowsword, false,
			'Damage a foe with a different type to ready Rainbow Sword. Switching saves progress.'),
		rainbowsword: pressureBadge('shadow', '⚔', 'Rainbow Sword', pressurePayoffs.rainbowsword, true),
		razorplumecharge: pressureBadge('steel', '➶', 'Razor Plume 1/2',
			pressurePayoffs.razorplumeready, false, 'Hit a foe with a Steel, Flying or slicing move. Switching saves charges.'),
		razorplumeready: pressureBadge('steel', '➶', 'Razor Plume ready', pressurePayoffs.razorplumeready, true),
		dewdropcharge: pressureBadge('tide', '◇', 'Dewdrop 1/2',
			pressurePayoffs.dewdropready, false, 'Land another Dragon or Water hit or survive an opposing attack. Switching saves charges.'),
		dewdropready: pressureBadge('tide', '◇', 'Dewdrop ready', pressurePayoffs.dewdropready, true),
		shellguardcharge: pressureBadge('steel', '⬡', 'Shellguard 1/2',
			pressurePayoffs.shellguardready, false, 'Land another Dragon or Steel hit or survive an opposing attack. Switching saves charges.'),
		shellguardready: pressureBadge('steel', '⬡', 'Shellguard ready', pressurePayoffs.shellguardready, true),
		deadeyecharge: pressureBadge('tide', '◎', 'Deadeye 1/2',
			pressurePayoffs.deadeyeready, false, 'Land another Water or Dragon hit. Switching saves charges.'),
		deadeyeready: pressureBadge('tide', '◎', 'Deadeye ready', pressurePayoffs.deadeyeready, true),
		pealcharge: pressureBadge('mind', '♫', 'Peal 1/2',
			pressurePayoffs.pealready, false, 'Land another sound or Steel hit to finish charging.'),
		pealready: pressureBadge('mind', '♫', 'Peal ready', pressurePayoffs.pealready, true),
		requiemcharge: pressureBadge('shadow', '♪', 'Requiem 1/2',
			pressurePayoffs.requiemready, false, 'Land another sound or Ghost hit to finish charging.'),
		requiemready: pressureBadge('shadow', '♪', 'Requiem ready', pressurePayoffs.requiemready, true),
		devotioncharge: pressureBadge('mind', '♡', 'Devotion 1/2',
			pressurePayoffs.devotionready, false, 'Land another Fairy or Psychic hit to finish charging.'),
		devotionready: pressureBadge('mind', '♡', 'Devotion ready', pressurePayoffs.devotionready, true),
		threefoldruincharge: pressureBadge('shadow', '▼', 'Ruin 1/2',
			pressurePayoffs.threefoldruinready, false, 'Land another Dark or Dragon hit to finish charging.'),
		threefoldruinready: pressureBadge('shadow', '▼', 'Ruin ready', pressurePayoffs.threefoldruinready, true),
		riptidecharge: pressureBadge('tide', '≋', 'Riptide 1/2', pressurePayoffs.riptideready, false,
			'Land another Water or Dark hit to finish charging.'),
		riptideready: pressureBadge('tide', '≋', 'Riptide ready', pressurePayoffs.riptideready, true),
		nightmarerealm: pressureBadge('shadow', '☾', 'Nightmare',
			'For two turns Bad Dreams affects this Pokémon even while awake and Night Terror has 110 power.', true),
		cosmicspincharge: pressureBadge('plasma', '✧', 'Spin 1/2',
			pressurePayoffs.cosmicspinready, false, 'Land another Water or Psychic hit to finish charging.'),
		cosmicspinready: pressureBadge('plasma', '✧', 'Spin ready', pressurePayoffs.cosmicspinready, true),
		// Partial charges are hidden by default. Mega Metagross has a single shared icon.
		limitlessphysical: null,
		limitlessspecial: null,
		infinityready: pressureBadge('mind', '∞', 'Infinity', pressurePayoffs.limitlessready, true,
			'Before release, halve one incoming attack, including every hit.', true),
		limitlessready: pressureBadge('mind', '∞', 'Limitless ready · Infinity spent',
			pressurePayoffs.limitlessready, true, '', true),
		shrineslice: pressureBadge('forge', '✦', 'Shrine 1/2', pressurePayoffs.shrineready, false, 'Land a non-slicing attack.'),
		shrineother: pressureBadge('forge', '✦', 'Shrine 1/2', pressurePayoffs.shrineready, false, 'Land a slicing attack.'),
		shrineready: pressureBadge('forge', '✦', 'Shrine ready', pressurePayoffs.shrineready, true),
		constructioncharge: pressureBadge('steel', '⬡', 'Forge 1/2',
			'Armor blocks critical hits and cuts damage by 20%.', false,
			'Hit a foe or survive an opposing hit to ready Perfect Sphere. Taking hits gives one charge per turn.'),
		sphereready: pressureBadge('steel', '●', 'Sphere',
			'120 BP adaptive. Bypasses screens and defensive boosts. A hit restores 1/4 HP. Construction pauses through the next turn. Forretress keeps Shell Armor.', true),
		killingintent: pressureBadge('plasma', '✧', 'Intent 1/2',
			'Switching keeps the mark.', false,
			'Hit the marked foe again to pierce it for 1/12 max HP and ready Sublight.'),
		sublight: pressureBadge('plasma', '✦', 'Sublight',
			'Next non-Z, non-Max attack gets +1 priority and 30% more power. Lightfall starts at 105 BP. A hit costs 1/8 HP once and spears one foe for 1/12 HP. One turn to recharge.', true),
		orbitshiftcharge: pressureBadge('mind', '◉', 'Orbit Shift 1/2',
			pressurePayoffs.orbitshiftready, false, 'Land another Ground or Psychic attack to get ready.'),
		orbitshiftready: pressureBadge('mind', '◉', 'Orbit Shift ready', pressurePayoffs.orbitshiftready, true),
		salvocharge: pressureBadge('tide', '◎', 'Salvo 1/2',
			pressurePayoffs.salvoready, false, 'Land another Pulse or bullet attack to get ready.'),
		salvoready: pressureBadge('tide', '◎', 'Salvo ready', pressurePayoffs.salvoready, true),
		formationcharge: pressureBadge('steel', '◆', 'Formation 1/2',
			pressurePayoffs.formationready, false, 'Land another Fighting or Steel attack to get ready.'),
		formationready: pressureBadge('steel', '◆', 'Formation ready', pressurePayoffs.formationready, true),
		kinshipcharge: pressureBadge('leaf', '♥', 'Kinship 1/2',
			pressurePayoffs.kinshipready, false, 'Land another Normal or Fighting attack to get ready.'),
		kinshipready: pressureBadge('leaf', '♥', 'Kinship ready', pressurePayoffs.kinshipready, true),
		whiteoutcharge: pressureBadge('tide', '❄', 'Whiteout 1/2',
			pressurePayoffs.whiteoutready, false, 'Land another Ice or Electric attack to get ready.'),
		whiteoutready: pressureBadge('tide', '❄', 'Whiteout ready', pressurePayoffs.whiteoutready, true),
		monsooncharge: pressureBadge('tide', '☂', 'Monsoon 1/2',
			pressurePayoffs.monsoonready, false, 'Land another Water or Grass attack to get ready.'),
		monsoonready: pressureBadge('tide', '☂', 'Monsoon ready', pressurePayoffs.monsoonready, true),
		sandwallcharge: pressureBadge('steel', '◆', 'Sandwall 1/2',
			pressurePayoffs.sandwallready, false, 'Land another Ground or Bug attack to get ready.'),
		sandwallready: pressureBadge('steel', '◆', 'Sandwall ready', pressurePayoffs.sandwallready, true),
		sunflarecharge: pressureBadge('sun', '☀', 'Sunflare 1/2',
			pressurePayoffs.sunflareready, false, 'Land another Fire or Dragon attack to get ready.'),
		sunflareready: pressureBadge('sun', '☀', 'Sunflare ready', pressurePayoffs.sunflareready, true),
		rebootcharge: pressureBadge('steel', '↻', 'Reboot 1/3',
			pressurePayoffs.rebootready, false, '2 more charges needed. Gain 1 per foe damaged per move.'),
		rebootsecondcharge: pressureBadge('steel', '↻', 'Reboot 2/3',
			pressurePayoffs.rebootready, false, 'Damage a foe once more to ready Reboot.'),
		rebootready: pressureBadge('steel', '↻', 'Reboot ready', pressurePayoffs.rebootready, true),
		grudgecharge: pressureBadge('shadow', '☾', 'Grudge 1/2',
			pressurePayoffs.grudgeready, false, 'Land another Ghost or Normal attack to get ready.'),
		grudgeready: pressureBadge('shadow', '☾', 'Grudge ready', pressurePayoffs.grudgeready, true),
		faultlinecharge: pressureBadge('forge', '◆', 'Fault Line 1/2',
			pressurePayoffs.faultlineready, false, 'Land another Ground, Dragon or slicing attack to get ready.'),
		faultlineready: pressureBadge('forge', '◆', 'Fault Line ready', pressurePayoffs.faultlineready, true),
		envycharge: pressureBadge('shadow', '☾', 'Envy 1/2',
			pressurePayoffs.envyready, false, 'Another Dark or Fairy hit readies Void Volley.'),
		envyready: pressureBadge('shadow', '☾', 'Envy ready', pressurePayoffs.envyready, true),
		knellcharge: pressureBadge('mind', '♪', 'Knell 1/2',
			pressurePayoffs.knellready, false, 'Ghost or Fairy hits ready Witch Moon. Aevian uses Grass instead of Fairy.'),
		knellready: pressureBadge('mind', '♪', 'Knell ready', pressurePayoffs.knellready, true),
		lanterncharge: pressureBadge('forge', '✦', 'Lantern 1/2',
			pressurePayoffs.lanternready, false, 'Another Fire or Ghost hit readies Lantern Wake. Burns fill both charges.'),
		lanternready: pressureBadge('forge', '✦', 'Lantern ready', pressurePayoffs.lanternready, true),
		plasmacharge: pressureBadge('plasma', '⚡', 'Plasma 1/2',
			pressurePayoffs.plasmacoreready, false, 'One more Fire or Electric target readies the core.'),
		plasmacoreready: pressureBadge('plasma', '⚡', 'Plasma ready', pressurePayoffs.plasmacoreready, true),
		plasmapressure1: pressureBadge('plasma', '⚡', 'Plasma 1/3',
			'Legacy replay: one charge.'),
		plasmapressure2: pressureBadge('plasma', '⚡', 'Plasma 2/3',
			'Legacy replay: two charges.'),
		plasmapressure3: pressureBadge('plasma', '⚡', 'Plasma ready',
			'The core is ready to discharge.', true),
		plasmaairborne: pressureBadge('plasma', '↑', 'Airborne',
			'Airborne. Electric attacks gain 20% power.'),
		plasmalanding: pressureBadge('plasma', '↓', 'Landing',
			'The next Fire attack gains 30% power.'),
		bloodwakecharge: pressureBadge('tide', '◢', 'Bloodwake 1/2',
			pressurePayoffs.bloodwakeready, false, 'Takes 25% less damage from opposing priority attacks. Another Water or Dark hit readies the bite.'),
		bloodwakeready: pressureBadge('tide', '◢', 'Bloodwake ready', pressurePayoffs.bloodwakeready, true),
		feedingcurrent: pressureBadge('tide', '↻', 'Feeding Current',
			'Bites heal 1/4 of HP damage dealt to foes while Bloodwake cools down.', true),
		bloodwakecircling: pressureBadge('tide', '↻', 'Circling',
			'Bloodwake cannot charge through the next two turns after release.'),
		calderacharge: pressureBadge('forge', '▲', 'Caldera 1/2',
			pressurePayoffs.calderaready, false, 'Cannot be forced out. Survive another opposing attack to ready the caldera.'),
		calderaready: pressureBadge('forge', '▲', 'Caldera ready', pressurePayoffs.calderaready, true),
		basaltshell: pressureBadge('forge', '◆', 'Basalt Shell',
			'Takes 25% less damage from opposing physical attacks while Caldera cools down.', true),
		calderaventing: pressureBadge('forge', '≈', 'Venting',
			'Caldera cannot charge through the next two turns after release.'),
		mistcharge: pressureBadge('tide', '≋', 'Mist 1/2',
			pressurePayoffs.mistready, false, 'Another Water or Dark hit readies Mist.'),
		mistready: pressureBadge('tide', '≋', 'Mist ready', pressurePayoffs.mistready, true),
		bastioncharge: pressureBadge('leaf', '⬟', 'Bastion 1/2',
			pressurePayoffs.bastionready, false, 'Fully block another opposing attack to ready Bastion.'),
		bastionready: pressureBadge('leaf', '⬟', 'Bastion ready', pressurePayoffs.bastionready, true),
		wardcharge: pressureBadge('mind', '◇', 'Ward 1/2',
			pressurePayoffs.wardready, false, 'Blocks opposing Sp. Atk drops. Another Psychic hit readies the ward.'),
		wardready: pressureBadge('mind', '◆', 'Ward ready', pressurePayoffs.wardready, true),
		fracturecharge: pressureBadge('mind', '✧', 'Fracture 1/2',
			pressurePayoffs.fractureready, false, 'Special Psychic attacks bypass positive defensive stages. Another Psychic hit readies Fracture.'),
		fractureready: pressureBadge('mind', '✦', 'Fracture ready', pressurePayoffs.fractureready, true),
		illomencharge: pressureBadge('shadow', '☽', 'Ill Omen 1/2',
			pressurePayoffs.illomenready, false, 'Another bite, slice or Razor Wind hit readies the omen.'),
		omenpulsecharged: pressureBadge('shadow', '&#10022;', 'Pulse 105',
			'Doom Warning reflected a move. Your next Omen Pulse has 105 BP instead of 90. Switching or using it spends the bonus, even into Protect.', true),
		illomencooling: pressureBadge('shadow', '&#9684;', 'Omen rest',
			'After releasing Ill Omen, no charges are gained for the rest of that turn or the following turn.'),
		illomenready: pressureBadge('shadow', '☾', 'Ill Omen ready', pressurePayoffs.illomenready, true),
		forgecharge: pressureBadge('forge', '◆', 'Heat 1/2',
			'At full Heat, recoil stops and Furnace Crash has at least 100 BP. ' + pressurePayoffs.forgeready,
			false, 'Half recoil. Fire or Fighting attacks gain 1 Heat per foe damaged. Switching saves Heat.'),
		forgeready: pressureBadge('forge', '◆', 'Meltdown', pressurePayoffs.forgeready, true,
			'No recoil. Furnace Crash has at least 100 BP. Fighting deals 10% more to burned foes.'),
		furnacecooling: pressureBadge('forge', '◇', 'Cooling',
			'Heat pauses until the end of the following turn. Flame Body doubles to 60% on contact, 100% on Volcanic. Cold Eclipse still prevents contact burns.', false),
		fulloutput: pressureBadge('forge', '◆', 'Full Output',
			'Next beam, pulse or blast gains 50% power. Granite Blast targets the lower defense. ' +
			'Heavy Artillery boosts pulse and bullet moves from 1.75× to 2×.', true),
		skyfoldguard: pressureBadge('tide', '◈', 'Sky Fold',
			'The first single-target non-contact hit deals 40% less damage.'),
		distortedspace: pressureBadge('tide', '◇', 'Distorted Space',
			'The next attack bypasses screens and defensive boosts. ' +
			'Thin Ice Breaker reaches 110 power and breaks screens.', true),
		projection4: projectionBadge(4),
		projection8: projectionBadge(8),
		projection12: projectionBadge(12),
		projection16: projectionBadge(16),
		projection20: projectionBadge(20),
		projection24: projectionBadge(24),
		projectionspeed: pressureBadge('plasma', '»', 'Top speed',
			'Freeze Frame spent. Keep attacking to retain +24% damage and +48% Speed.'),
		freezeframe: pressureBadge('shadow', '◫', 'Framed',
			'Half Speed through the end of the next turn. The next opposing hit deals 25% more damage and breaks the frame. You can still act or switch.'),
		obsessioncharge: pressureBadge('forge', '♦', 'Obsession 1/3',
			'Solo. Each foe hit or burned builds Obsession. Three charges start Great Fire.',
			false, 'Next charge reduces incoming attack damage by 25%.'),
		obsessionguard: pressureBadge('forge', '♦', 'Obsession 2/3',
			'Takes 25% less attack damage. One more charge ignites The Great Fire.',
			false, 'Fire gains STAB and 30% power. Lose 1/16 HP per turn and cannot heal.'),
		thegreatfire: pressureBadge('forge', '♦', 'Great Fire',
			greatFireHelp + 'Fire gains STAB and 30% power. Ignores defensive boosts. Foes lose 1/16 HP or 1/8 if burned. ' +
			'Only Last Smile can heal you. Lose 1/16 HP per turn. Ignites Flower Garden at stage 3+ ' +
			'unless rain or Water Sport prevents it. An attacker that KOs the user risks a burn.', true),
		sanctuaryguard: pressureBadge('mind', '\u2b1f', 'Guard', sanctuaryGuardHelp),
		paradiseguard: pressureBadge('mind', '⬟', 'Guard', 'Take 20% less from the next opposing attack.'),
		frostguard: pressureBadge('tide', '❄', 'Guard', 'Frozen Devotion cuts damage from the next opposing attack by 25%.'),
		clockone: pressureBadge('mind', '◷', '1/3', 'Both sides share time. Land two more Star Platinum punches or The World attacks.', false, 'Time'),
		clocktwo: pressureBadge('mind', '◷', '2/3', 'One more Star Platinum punch or The World attack readies Stopped Time for both sides.', false, 'Time'),
		clockready: pressureBadge('mind', '◷', 'Ready', 'After charging, a Star Platinum punch or The World attack opens Stopped Time for both sides. +2 priority. Ignores priority blockers, redirection and defensive boosts. Half damage through Protect.', true, 'Time'),
		clockstopped: pressureBadge('mind', '◷', 'Stopped', 'Both sides get +2 priority on qualifying moves. Ignores priority blockers, redirection and defensive boosts. Half damage through Protect.', true, 'Time'),
		boundone: pressureBadge('mind', '◇', '1/3', 'Two more hits trigger Full Bond. Each foe counts once per move.', false, 'Bond'),
		boundtwo: pressureBadge('mind', '◇', '2/3', 'One more damaging hit triggers Full Bond and restores 1/4 HP.', false, 'Bond'),
		fullbond: pressureBadge('mind', '◆', 'Full Bond', 'For three turns, take 20% less attack damage. Copied moves gain 20% power. Pure Love drains 25% of damage dealt.', true),
		kingsmark: pressureBadge('mind', '♚', 'Curse', 'Lose 1/16 HP per turn for three turns. Hex doubles against you. Switching clears the curse.'),
		// Earlier replays used individual marks. Current stars are timed side conditions.
		whitestar: pressureBadge('tide', '☆', 'White Star',
			'For 3 turns, the next attack deals 35% less and heals its target by 1/8 HP. Both stars together cover the whole side. ' +
			'Delcatty also cures status. With Final Cut, a spent White Star turns black.'),
		blackstar: pressureBadge('mind', '★', 'Black Star',
			'For 3 turns, the next Final Cut attack gains 35% power, ignores defensive boosts and heals both partners by 1/8 HP. ' +
			'Curtain Fall clears the highest boost. With Perfect Idol, one spent Black Star per entry turns white.'),
		oildelivery: pressureBadge('forge', '◈', 'Oil Delivery',
			'The merchant’s teammate deals 25% more damage on the next hit and heals 1/8 max HP. ' +
			'Great Fire Oil instead boosts the first family hit by 25% without healing. Switching clears Oil.', false, '', true),
		dollrevenge: pressureBadge('forge', '✦', 'Cursed Doll', 'Next slicing hit will be critical.', true),
		hunted: pressureBadge('forge', '◎', 'Hunted', 'Personal Hunt gives the Tamer +15% damage next turn. Either switch ends it. Great Fire blocks boosts.'),
		packfear: pressureBadge('forge', '▼', 'Pack Fear', 'Next attack deals 40% less damage.'),
		frenzycharge: pressureBadge('forge', '◆', 'Frenzy 1/2', 'Each foe damaged adds one charge.',
			false, 'One more charge readies a 50 BP Dark follow-up.'),
		frenzyready: pressureBadge('forge', '◆', 'Frenzy', 'Next hit adds one 50-power adaptive Dark strike. A ready Parade also lowers the higher offense on hit three.', true),
		positivecharge: pressureBadge('plasma', '⚡', 'Charge 1/2',
			'Switching preserves marks. Once polarized, the next Electric hit from that user ' +
			'discharges for 50% more power.', false, 'Another hit from the same Thunder God polarizes this foe.'),
		polarized: pressureBadge('plasma', '⚡', 'Polarized',
			'The marking user’s next Electric hit cannot miss, gains 50% power and has a 30% paralysis chance.', true),
		amberearned: pressureBadge('forge', '◆', 'Amber earned',
			'At half HP or below, Thunder God awakens for three turns. Switching preserves this unlock.'),
		mythicalbeastamber: pressureBadge('forge', '⚡', 'Amber',
			'Three turns of +1 Speed and higher offense. Electric moves cannot miss and gain 30% power. ' +
			'No healing. Lose 1/8 HP per turn. Switching ends Amber.', true),
		jetstreamdragoncharge: pressureBadge('tide', '➤', 'Jetstream 1/2',
			pressurePayoffs.jetstreamready, false, 'Dragon hit recorded. Land a Flying hit to get ready.'),
		jetstreamcharge: pressureBadge('tide', '➤', 'Jetstream 1/2',
			pressurePayoffs.jetstreamready, false, 'Flying hit recorded. Land a Dragon hit to get ready.'),
		jetstreamready: pressureBadge('tide', '➤', 'Jetstream ready', pressurePayoffs.jetstreamready, true),
		seismiccharge: pressureBadge('leaf', '≋', 'Seismic 1/2',
			pressurePayoffs.seismicready, false, 'Another sound hit readies the tremor.'),
		seismicready: pressureBadge('leaf', '≋', 'Seismic ready', pressurePayoffs.seismicready, true),
		aftershockguard: pressureBadge('leaf', '⬟', 'Aftershock Guard',
			'The next opposing attack deals 25% less damage across all hits.', true),
		crossfireguard25: pressureBadge('steel', '⬟', 'Crossfire −25%',
			'This Pokémon takes 25% less damage from the second opposing player to hit it this turn.'),
		crossfirebrace: pressureBadge('steel', '⬟', 'Braced',
			'Quick Guard is ready. After one opponent hits this Pokémon, other players deal 60% less damage this turn.'),
		rearguard: pressureBadge('steel', '⬟', 'Rear Guard',
			'Covering a wounded teammate. The first attack deals 30% less damage. The second FFA attacker loses status, flinches and stat drops this turn.'),
		crossfireguard40: pressureBadge('steel', '⬟', 'Crossfire −40%',
			'This attacker deals 40% less damage to this Pokémon under Crossfire Guard.'),
		crossfireguard50: pressureBadge('steel', '⬟', 'Crossfire −50%',
			'Divine Favor and Immutable halve damage from the second opposing player this turn. Hold the Line halves damage from the third.'),
		crossfireguard70: pressureBadge('steel', '⬟', 'Crossfire −70%',
			'The third opposing player to damage this Pokémon this turn deals 70% less damage.'),
		blessing1: pressureBadge('steel', '✦', 'Blessing 1/3',
			'Start with 1 blessing once per battle. Slices grant 1 per foe or 2 against a boosted foe. Your guard and low-HP heal each grant 1. Switching keeps blessings.'),
		blessing2: pressureBadge('steel', '✦', 'Blessing 2/3',
			'One more blessing readies Heaven’s Verdict. Land a slice or trigger your super-effective guard or low-HP heal. Switching keeps blessings.'),
		verdictready: pressureBadge('steel', '⚔', 'Verdict Ready',
			'Your next successful slice gains 50% power instead of 20%, bypasses screens, clears boosts and heals 1/4 HP once. Restores your 25% guard against the next super-effective attack. Earn 3 more blessings to repeat. Does not stack with Sharpness.', true),
		crossfireguard60: pressureBadge('steel', '⬟', 'Crossfire −60%',
			'Quick Guard reduces damage from the second and third opposing players by 60% this turn.'),
		corneredinstinctready: pressureBadge('forge', '!', 'Cornered +1',
			'The next damaging move gets +1 priority. Expires at the end of the following turn.', true),
		ironpressure: pressureBadge('steel', '⬢', 'Iron Pressure 1/2',
			pressurePayoffs.ironpressureready, false, 'Anchored. Another opposing attack can fill Iron Pressure.'),
		ironpressureready: pressureBadge('steel', '⬢', 'Iron Pressure ready', pressurePayoffs.ironpressureready, true),
		choruscharge: pressureBadge('chorus', '♪', 'Chorus 1/2',
			pressurePayoffs.chorusready, false, 'First note clears Taunt and confusion and sets three turns of Mist. Another sound hit sets Safeguard and readies Chorus.'),
		chorusready: pressureBadge('chorus', '♫', 'Chorus ready', pressurePayoffs.chorusready, true),
		witchfire: pressureBadge('shadow', '✧', 'Witchfire', 'Lose 1/8 max HP at the end of the turn it hits and the next turn. Switch out to clear the curse.'),
		hexpressure12: pressureBadge('shadow', '✧', 'Hex 1/2',
			pressurePayoffs.hexpressure22, false, 'First charge uses Spite. Next, hit a statused or cursed foe or lower an offense with Hexfire to Disable its last move. Each charge heals 1/16 HP.'),
		hexpressure22: pressureBadge('shadow', '✦', 'Hex ready', pressurePayoffs.hexpressure22, true),
		canopycharge: pressureBadge('leaf', '♧', 'Canopy 1/2',
			pressurePayoffs.canopyready, false, 'Another Grass or slicing hit readies Canopy.'),
		canopyready: pressureBadge('leaf', '♧', 'Canopy ready', pressurePayoffs.canopyready, true),
		footworkcharge: pressureBadge('forge', '◆', 'Footwork 1/2',
			pressurePayoffs.footworkready, false, 'One more Fire, Fighting or kick hit to a foe’s HP readies Footwork.'),
		footworkready: pressureBadge('forge', '◆', 'Footwork ready', pressurePayoffs.footworkready, true),
		footworkguard: pressureBadge('forge', '◇', 'Footwork Guard',
			'The next opposing physical hit deals 35% less damage.', true),
		leveecharge: pressureBadge('tide', '≋', 'Levee 1/2',
			pressurePayoffs.leveeready, false, 'Another Water or Ground hit readies Levee.'),
		leveeready: pressureBadge('tide', '≋', 'Levee ready', pressurePayoffs.leveeready, true),
		lockjawcharge: pressureBadge('tide', '◆', 'Lockjaw 1/2',
			pressurePayoffs.lockjawready, false, 'Land another bite or damage a foe with Rough Skin.'),
		lockjawready: pressureBadge('tide', '◆', 'Lockjaw ready', pressurePayoffs.lockjawready, true),
		sheltercharge: pressureBadge('leaf', '♧', 'Shelter 1/2',
			pressurePayoffs.shelterready, false, 'Land another Grass or Fairy attack.'),
		shelterready: pressureBadge('leaf', '♧', 'Shelter ready', pressurePayoffs.shelterready, true),
		solarbrandcharge: pressureBadge('forge', '☀', 'Brand 1/2',
			pressurePayoffs.solarbrandready, false, 'Land another Fire or Grass attack.'),
		solarbrandready: pressureBadge('forge', '☀', 'Brand ready', pressurePayoffs.solarbrandready, true),
		iaicharge: pressureBadge('steel', '⚔', 'Iai 1/2',
			pressurePayoffs.iaiready, false, 'Another slicing hit on opposing HP readies the signature cut.'),
		iaiready: pressureBadge('steel', '⚔', 'Iai ready', pressurePayoffs.iaiready, true),
		bellprimed: pressureBadge('steel', '♢', 'Bell primed',
			'The next Steel or Psychic hit lowers the foe’s Sp. Atk by one.', true),
		orbitbeam: pressureBadge('mind', '☾', 'Orbit beam ready',
			'Clefable or an active ally can use one instant Meteor Beam.', true),
		laserfocus: ['Laser Focus', 'good'],
		aimassistlock: ['Lock-On', 'good'],
		aegischarge:
			'<span class="good" title="The next damaging attack matching this Aegis (Grass, Fire, or Water) gains 20% power. Attacking spends the charge even on a miss or Protect. Switching clears it.">Aegis&nbsp;Charge</span> ',
		moltenguard: ['Molten Guard', 'good'],
		activenoguard: ['Active No Guard', 'good'],
		sealing:
			'<span class="sealing-status" title="Shared moves are sealed while Keystone Seal is active.">Sealing</span> ',
		spotlight: ['Spotlight', 'neutral'],
		itemremoved: null,
		// partial trapping
		bind: ['Bind', 'bad'],
		clamp: ['Clamp', 'bad'],
		firespin: ['Fire Spin', 'bad'],
		infestation: ['Infestation', 'bad'],
		magmastorm: ['Magma Storm', 'bad'],
		sandtomb: ['Sand Tomb', 'bad'],
		snaptrap: ['Snap Trap', 'bad'],
		thundercage: ['Thunder Cage', 'bad'],
		whirlpool: ['Whirlpool', 'bad'],
		wrap: ['Wrap', 'bad'],
		// Gen 1-2
		mist: ['Mist', 'good'],
		// Gen 1
		lightscreen: ['Light Screen', 'good'],
		reflect: ['Reflect', 'good'],
	};
	forme = '';
	cryurl: string | undefined = undefined;

	subsp: SpriteData | null = null;
	$sub: JQuery | null = null;
	isSubActive = false;

	$statbar: JQuery | null = null;
	isFrontSprite: boolean;
	isMissedPokemon = false;
	/**
	 * If the pokemon is transformed, sprite.sp will be the transformed
	 * SpriteData and sprite.oldsp will hold the original form's SpriteData
	 */
	oldsp: SpriteData | null = null;

	statbarLeft = 0;
	statbarTop = 0;
	left = 0;
	top = 0;

	effects: {[id: string]: Sprite[]} = {};

	constructor(spriteData: SpriteData | null, pos: InitScenePos, scene: BattleScene, isFrontSprite: boolean) {
		super(spriteData, pos, scene);
		if (this.$el) this.$el.css({'backface-visibility': 'hidden'});
		this.cryurl = this.sp.cryurl;
		this.isFrontSprite = isFrontSprite;
	}
	destroy() {
		if (this.$el) this.$el.remove();
		this.$el = null!;
		if (this.$statbar) this.$statbar.remove();
		this.$statbar = null;
		if (this.$sub) this.$sub.remove();
		this.$sub = null;
		this.scene = null!;
	}

	delay(time: number) {
		this.$el.delay(time);
		if (this.$sub) this.$sub.delay(time);
		return this;
	}
	anim(end: ScenePos, transition?: string) {
		end = {
			x: this.x,
			y: this.y,
			z: this.z,
			scale: 1,
			opacity: 1,
			time: 500,
			...end,
		};
		const [$el, sp] = (this.isSubActive ? [this.$sub!, this.subsp!] : [this.$el, this.sp]);
		$el.animate(this.scene.posT(end, sp, transition, this), end.time!);
		return this;
	}

	behindx(offset: number) {
		return this.x + (this.isFrontSprite ? 1 : -1) * offset;
	}
	behindy(offset: number) {
		return this.y + (this.isFrontSprite ? -1 : 1) * offset;
	}
	leftof(offset: number) {
		return this.x + (this.isFrontSprite ? 1 : -1) * offset;
	}
	behind(offset: number) {
		return this.z + (this.isFrontSprite ? 1 : -1) * offset;
	}

	removeTransform() {
		if (!this.scene.animating) return;
		if (!this.oldsp) return;
		let sp = this.oldsp;
		this.cryurl = sp.cryurl;
		this.sp = sp;
		this.oldsp = null;

		const $el = this.isSubActive ? this.$sub! : this.$el;
		$el.attr('src', sp.url!);
		$el.css(this.scene.pos({
			x: this.x,
			y: this.y,
			z: (this.isSubActive ? this.behind(30) : this.z),
			opacity: (this.$sub ? .3 : 1),
		}, sp));
	}
	animSub(instant?: boolean, noAnim?: boolean) {
		if (!this.scene.animating) return;
		if (this.$sub) return;
		const subsp = Dex.getSpriteData('substitute', this.isFrontSprite, {
			gen: this.scene.gen,
			mod: this.scene.mod,
		});
		this.subsp = subsp;
		this.$sub = $('<img src="' + subsp.url + '" style="display:block;opacity:0;position:absolute"' + (subsp.pixelated ? ' class="pixelated"' : '') + ' />');
		this.scene.$spritesFront[+this.isFrontSprite].append(this.$sub);
		this.isSubActive = true;
		if (instant) {
			if (!noAnim) this.animReset();
			return;
		}
		this.$el.animate(this.scene.pos({
			x: this.x,
			y: this.y,
			z: this.behind(30),
			opacity: 0.3,
		}, this.sp), 500);
		this.$sub.css(this.scene.pos({
			x: this.x,
			y: this.y + 50,
			z: this.z,
			opacity: 0,
		}, subsp));
		this.$sub.animate(this.scene.pos({
			x: this.x,
			y: this.y,
			z: this.z,
		}, subsp), 500);
		this.scene.waitFor(this.$sub);
	}
	animSubFade(instant?: boolean) {
		if (!this.$sub || !this.scene.animating) return;
		this.isSubActive = false;
		if (instant) {
			this.$sub.remove();
			this.$sub = null;
			this.animReset();
			return;
		}
		if (this.scene.timeOffset) {
			this.$el.delay(this.scene.timeOffset);
			this.$sub.delay(this.scene.timeOffset);
		}
		this.$sub.animate(this.scene.pos({
			x: this.x,
			y: this.y - 50,
			z: this.z,
			opacity: 0,
		}, this.subsp!), 500);

		this.$sub = null;
		this.anim({time: 500});
		if (this.scene.animating) this.scene.waitFor(this.$el);
	}
	beforeMove() {
		if (!this.scene.animating) return false;
		if (!this.isSubActive) return false;
		this.isSubActive = false;
		this.anim({time: 300});
		this.$sub!.animate(this.scene.pos({
			x: this.leftof(-50),
			y: this.y,
			z: this.z,
			opacity: 0.5,
		}, this.subsp!), 300);
		for (const side of this.scene.battle.sides) {
			for (const active of side.active) {
				if (active && active.sprite !== this) {
					active.sprite.delay(300);
				}
			}
		}
		this.scene.wait(300);
		this.scene.waitFor(this.$el);

		return true;
	}
	afterMove() {
		if (!this.scene.animating) return false;
		if (!this.$sub || this.isSubActive) return false;
		this.isSubActive = true;
		this.$sub.delay(300);
		this.$el.add(this.$sub).promise().done(() => {
			if (!this.$sub || !this.$el) return;
			this.$el.animate(this.scene.pos({
				x: this.x,
				y: this.y,
				z: this.behind(30),
				opacity: 0.3,
			}, this.sp), 300);
			this.anim({time: 300});
		});
		return false;
	}
	removeSub() {
		if (!this.$sub) return;
		this.isSubActive = false;
		if (!this.scene.animating) {
			this.$sub.remove();
		} else {
			const $sub = this.$sub;
			$sub.animate({
				opacity: 0,
			}, () => {
				$sub.remove();
			});
		}
		this.$sub = null;
	}
	reset(pokemon: Pokemon) {
		this.clearEffects();

		if (pokemon.volatiles.formechange || pokemon.volatiles.dynamax || pokemon.volatiles.terastallize) {
			if (!this.oldsp) this.oldsp = this.sp;
			this.sp = Dex.getSpriteData(pokemon, this.isFrontSprite, {
				gen: this.scene.gen,
				mod: this.scene.mod,
			});
		} else if (this.oldsp) {
			this.sp = this.oldsp;
			this.oldsp = null;
		}

		// I can rant for ages about how jQuery sucks, necessitating this function
		// The short version is: after calling elem.finish() on an animating
		// element, there appear to be a grand total of zero ways to hide it
		// afterwards. I've tried `elem.css('display', 'none')`, `elem.hide()`,
		// `elem.hide(1)`, `elem.hide(1000)`, `elem.css('opacity', 0)`,
		// `elem.animate({opacity: 0}, 1000)`.
		// They literally all do nothing, and the element retains
		// a style attribute containing `display: inline-block` and `opacity: 1`
		// Only forcibly removing the element from the DOM actually makes it
		// disappear, so that's what we do.
		if (this.$el) {
			this.$el.stop(true, false);
			this.$el.remove();
			const $newEl = $(
				'<img src="' +
					this.sp.url +
					'" style="display:none;position:absolute"' +
					(this.sp.pixelated ? ' class="pixelated"' : '') +
					' />'
			);
			this.$el = $newEl;
		}

		if (!pokemon.isActive()) {
			if (this.$statbar) {
				this.$statbar.remove();
				this.$statbar = null;
			}
			return;
		}

		if (this.$el) this.scene.$sprites[+this.isFrontSprite].append(this.$el);
		this.recalculatePos(pokemon.slot);
		this.resetStatbar(pokemon);
		this.$el.css(this.scene.pos({
			display: 'block',
			x: this.x,
			y: this.y,
			z: this.z,
		}, this.sp));

		for (const id in pokemon.volatiles) this.addEffect(id as ID, true);
		for (const id in pokemon.turnstatuses) this.addEffect(id as ID, true);
		for (const id in pokemon.movestatuses) this.addEffect(id as ID, true);
	}
	animReset() {
		if (!this.scene.animating) return;
		if (this.$sub) {
			this.isSubActive = true;
			this.$el.stop(true, false);
			this.$sub.stop(true, false);
			this.$el.css(this.scene.pos({
				x: this.x,
				y: this.y,
				z: this.behind(30),
				opacity: .3,
			}, this.sp));
			this.$sub.css(this.scene.pos({
				x: this.x,
				y: this.y,
				z: this.z,
			}, this.subsp!));
		} else {
			this.$el.stop(true, false);
			this.$el.css(this.scene.pos({
				x: this.x,
				y: this.y,
				z: this.z,
			}, this.sp));
		}
	}
	recalculatePos(slot: number) {
		let moreActive = this.scene.activeCount - 1;
		let statbarOffset = 0;
		const isFFA = this.scene.battle.gameType === 'freeforall';
		if (isFFA) {
			// create a gap between Pokemon on the same "side" as a distinction between FFA and Multi battles
			moreActive++;
			if (slot) slot++;
		}
		if (this.scene.gen <= 4 && moreActive) {
			this.x = (slot - 0.52) * (this.isFrontSprite ? 1 : -1) * -55;
			this.y = (this.isFrontSprite ? 1 : -1) + 1;
			if (this.isFrontSprite) statbarOffset = 30 * slot;
			if (!this.isFrontSprite) statbarOffset = -28 * slot;
		} else {
			switch (moreActive) {
			case 0:
				this.x = 0;
				break;
			case 1:
				if (this.sp.pixelated) {
					this.x = (slot * -100 + 18) * (this.isFrontSprite ? 1 : -1);
				} else {
					this.x = (slot * -75 + 18) * (this.isFrontSprite ? 1 : -1);
				}
				break;
			case 2:
				this.x = (slot * -70 + 20) * (this.isFrontSprite ? 1 : -1);
				break;
			}
			this.y = this.isFrontSprite ? slot * 7 : slot * -10;
			if (this.isFrontSprite) statbarOffset = 17 * slot;
			if (this.isFrontSprite && !moreActive && this.sp.pixelated) statbarOffset = 15;
			if (!this.isFrontSprite) statbarOffset = -7 * slot;
			if (this.isFrontSprite && moreActive === 2) statbarOffset = 14 * slot - 10;
		}
		// Slot offsets must not push cropped artwork below the foreground edge.
		if (!this.isFrontSprite && isBottomAlignedBackSprite(this.sp.url || "")) this.y = 0;
		if (this.scene.gen <= 2) {
			statbarOffset += this.isFrontSprite ? 20 : 1;
		} else if (this.scene.gen <= 3) {
			statbarOffset += this.isFrontSprite ? 30 : 5;
		} else if (this.scene.gen !== 5) {
			statbarOffset += this.isFrontSprite ? 30 : 20;
		}

		let pos = this.scene.pos({
			x: this.x,
			y: this.y,
			z: this.z,
		}, {
			w: 0,
			h: 96,
		});
		pos.top += 40;

		this.left = pos.left;
		this.top = pos.top;
		this.statbarLeft = pos.left - 80;
		this.statbarTop = pos.top - 73 - statbarOffset;
		// The clear arena is x=100..540. Keep two 155px HP bars clear of each other
		// and the field display, independent of how far apart the sprites are.
		if (this.scene.battle.gameType === 'doubles') {
			this.statbarLeft = this.isFrontSprite ? (slot ? 209 : 373) : (slot ? 271 : 104);
			this.statbarTop = this.isFrontSprite ? 21 : (slot ? 165 : 126);
		} else if (!moreActive && this.scene.gen === 5) {
			this.statbarTop -= this.isFrontSprite ? 16 : 12;
		}
		if (this.statbarTop < -4) this.statbarTop = -4;

		if (moreActive) {
			// make sure element is in the right z-order
			if (!!slot === this.isFrontSprite) {
				this.$el.prependTo(this.$el.parent());
			} else {
				this.$el.appendTo(this.$el.parent());
			}
		}
	}
	animSummon(pokemon: Pokemon, slot: number, instant?: boolean) {
		if (!this.scene.animating) return;
		this.scene.$sprites[+this.isFrontSprite].append(this.$el);
		this.recalculatePos(slot);

		// 'z-index': (this.isFrontSprite ? 4-slot : 1+slot),
		if (instant) {
			this.$el.css('display', 'block');
			this.animReset();
			this.resetStatbar(pokemon);
			if (pokemon.hasVolatile('substitute' as ID)) this.animSub(true);
			return;
		}
		if (this.cryurl) {
			BattleSound.playEffect(this.cryurl);
		}
		this.$el.css(this.scene.pos({
			display: 'block',
			x: this.x,
			y: this.y - 10,
			z: this.z,
			scale: 0,
			opacity: 0,
		}, this.sp));
		this.scene.showEffect('pokeball', {
			opacity: 0,
			x: this.x,
			y: this.y + 30,
			z: this.behind(50),
			scale: .7,
		}, {
			opacity: 1,
			x: this.x,
			y: this.y - 10,
			z: this.z,
			time: 300 / this.scene.acceleration,
		}, 'ballistic2', 'fade');
		if (this.scene.gen <= 4) {
			this.delay(this.scene.timeOffset + 300 / this.scene.acceleration).anim({
				x: this.x,
				y: this.y,
				z: this.z,
				time: 400 / this.scene.acceleration,
			});
		} else {
			this.delay(this.scene.timeOffset + 300 / this.scene.acceleration).anim({
				x: this.x,
				y: this.y + 30,
				z: this.z,
				time: 400 / this.scene.acceleration,
			}).anim({
				x: this.x,
				y: this.y,
				z: this.z,
				time: 300 / this.scene.acceleration,
			}, 'accel');
		}
		if (this.sp.shiny && this.scene.acceleration < 2) BattleOtherAnims.shiny.anim(this.scene, [this]);
		this.scene.waitFor(this.$el);

		if (pokemon.hasVolatile('substitute' as ID)) {
			this.animSub(true, true);
			this.$sub!.css(this.scene.pos({
				x: this.x,
				y: this.y,
				z: this.z,
			}, this.subsp!));
			this.$el.animate(this.scene.pos({
				x: this.x,
				y: this.y,
				z: this.behind(30),
				opacity: 0.3,
			}, this.sp), 300);
		}

		this.resetStatbar(pokemon, true);
		this.scene.updateSidebar(pokemon.side);
		this.$statbar!.css({
			display: 'block',
			left: this.statbarLeft,
			top: this.statbarTop + 20,
			opacity: 0,
		});
		this.$statbar!.delay(300 / this.scene.acceleration).animate({
			top: this.statbarTop,
			opacity: 1,
		}, 400 / this.scene.acceleration);

		this.dogarsCheck(pokemon);
	}
	animDragIn(pokemon: Pokemon, slot: number) {
		if (!this.scene.animating) return;
		this.scene.$sprites[+this.isFrontSprite].append(this.$el);
		this.recalculatePos(slot);

		// 'z-index': (this.isFrontSprite ? 4-slot : 1+slot),
		this.$el.css(this.scene.pos({
			display: 'block',
			x: this.leftof(-100),
			y: this.y,
			z: this.z,
			opacity: 0,
		}, this.sp));
		this.delay(300).anim({
			x: this.x,
			y: this.y,
			z: this.z,
			time: 400,
		}, 'decel');
		if (!!this.scene.animating && this.sp.shiny) BattleOtherAnims.shiny.anim(this.scene, [this]);
		this.scene.waitFor(this.$el);
		this.scene.timeOffset = 700;

		this.resetStatbar(pokemon, true);
		this.scene.updateSidebar(pokemon.side);
		this.$statbar!.css({
			display: 'block',
			left: this.statbarLeft + (this.isFrontSprite ? -100 : 100),
			top: this.statbarTop,
			opacity: 0,
		});
		this.$statbar!.delay(300).animate({
			left: this.statbarLeft,
			opacity: 1,
		}, 400);

		this.dogarsCheck(pokemon);
	}
	animDragOut(pokemon: Pokemon) {
		if (!this.scene.animating) return this.animUnsummon(pokemon, true);
		if (this.$sub) {
			this.isSubActive = false;
			const $sub = this.$sub;
			$sub.animate(this.scene.pos({
				x: this.leftof(100),
				y: this.y,
				z: this.z,
				opacity: 0,
				time: 400,
			}, this.subsp!), () => {
				$sub.remove();
			});
			this.$sub = null;
		}
		this.anim({
			x: this.leftof(100),
			y: this.y,
			z: this.z,
			opacity: 0,
			time: 400,
		}, 'accel');

		this.updateStatbar(pokemon, true);
		let $statbar = this.$statbar;
		if ($statbar) {
			this.$statbar = null;
			$statbar.animate({
				left: this.statbarLeft - (this.isFrontSprite ? -100 : 100),
				opacity: 0,
			}, 300 / this.scene.acceleration, () => {
				$statbar!.remove();
			});
		}
	}
	animUnsummon(pokemon: Pokemon, instant?: boolean) {
		this.removeSub();
		if (!this.scene.animating || instant) {
			this.$el.hide();
			if (this.$statbar) {
				this.$statbar.remove();
				this.$statbar = null;
			}
			return;
		}
		if (this.scene.gen <= 4) {
			this.anim({
				x: this.x,
				y: this.y - 25,
				z: this.z,
				scale: 0,
				opacity: 0,
				time: 400 / this.scene.acceleration,
			});
		} else {
			this.anim({
				x: this.x,
				y: this.y - 40,
				z: this.z,
				scale: 0,
				opacity: 0,
				time: 400 / this.scene.acceleration,
			});
		}
		this.scene.showEffect('pokeball', {
			opacity: 1,
			x: this.x,
			y: this.y - 40,
			z: this.z,
			scale: .7,
			time: 300 / this.scene.acceleration,
		}, {
			opacity: 0,
			x: this.x,
			y: this.y,
			z: this.behind(50),
			time: 700 / this.scene.acceleration,
		}, 'ballistic2');
		if (this.scene.acceleration < 3) this.scene.wait(600 / this.scene.acceleration);

		this.updateStatbar(pokemon, true);
		let $statbar = this.$statbar;
		if ($statbar) {
			this.$statbar = null;
			$statbar.animate({
				left: this.statbarLeft + (this.isFrontSprite ? 50 : -50),
				opacity: 0,
			}, 300 / this.scene.acceleration, () => {
				$statbar!.remove();
			});
		}
	}
	animFaint(pokemon: Pokemon) {
		this.removeSub();
		if (!this.scene.animating) {
			this.$el.remove();
			if (this.$statbar) {
				this.$statbar.remove();
				this.$statbar = null;
			}
			return;
		}
		this.updateStatbar(pokemon, false, true);
		this.scene.updateSidebar(pokemon.side);
		if (this.cryurl) {
			BattleSound.playEffect(this.cryurl);
		}
		this.anim({
			y: this.y - 80,
			opacity: 0,
		}, 'accel');
		this.scene.waitFor(this.$el);
		this.$el.promise().done(() => {
			this.$el.remove();
		});

		let $statbar = this.$statbar;
		if ($statbar) {
			this.$statbar = null;
			$statbar.animate({
				opacity: 0,
			}, 300, () => {
				$statbar!.remove();
			});
		}
	}
	animTransform(pokemon: Pokemon, isCustomAnim?: boolean, isPermanent?: boolean) {
		if (!this.scene.animating && !isPermanent) return;
		let sp = Dex.getSpriteData(pokemon, this.isFrontSprite, {
			gen: this.scene.gen,
			mod: this.scene.mod,
		});
		let oldsp = this.sp;
		if (isPermanent) {
			if (pokemon.volatiles.dynamax) {
				// if a permanent forme change happens while dynamaxed, we need an undynamaxed sprite to go back to
				this.oldsp = Dex.getSpriteData(pokemon, this.isFrontSprite, {
					gen: this.scene.gen,
					mod: this.scene.mod,
					dynamax: false,
				});
			} else {
				this.oldsp = null;
			}
		} else if (!this.oldsp) {
			this.oldsp = oldsp;
		}
		this.sp = sp;
		this.cryurl = sp.cryurl;

		if (!this.scene.animating) return;
		let speciesid = toID(pokemon.getSpeciesForme());
		let doCry = false;
		const scene = this.scene;
		if (isCustomAnim) {
			if (speciesid === 'kyogreprimal') {
				BattleOtherAnims.primalalpha.anim(scene, [this]);
				doCry = true;
			} else if (speciesid === 'groudonprimal') {
				BattleOtherAnims.primalomega.anim(scene, [this]);
				doCry = true;
			} else if (speciesid === 'necrozmaultra') {
				BattleOtherAnims.ultraburst.anim(scene, [this]);
				doCry = true;
			} else if (speciesid === 'zygardecomplete') {
				BattleOtherAnims.powerconstruct.anim(scene, [this]);
			} else if (speciesid === 'wishiwashischool' || speciesid === 'greninjaash') {
				BattleOtherAnims.schoolingin.anim(scene, [this]);
			} else if (speciesid === 'wishiwashi') {
				BattleOtherAnims.schoolingout.anim(scene, [this]);
			} else if (speciesid === 'mimikyubusted' || speciesid === 'mimikyubustedtotem') {
				// standard animation
			} else {
				BattleOtherAnims.megaevo.anim(scene, [this]);
				doCry = true;
			}
		}
		// Constructing here gives us 300ms extra time to preload the new sprite
		let $newEl = $(
			'<img src="' +
				sp.url +
				'" style="display:block;opacity:0;position:absolute"' +
				(sp.pixelated ? ' class="pixelated"' : '') +
				' />'
		);
		$newEl.css(this.scene.pos({
			x: this.x,
			y: this.y,
			z: this.z,
			yscale: 0,
			xscale: 0,
			opacity: 0,
		}, sp));
		if (speciesid === 'palafinhero') {
			this.$el.replaceWith($newEl);
			this.$el = $newEl;
		} else {
			this.$el.animate(this.scene.pos({
				x: this.x,
				y: this.y,
				z: this.z,
				yscale: 0,
				xscale: 0,
				opacity: 0.3,
			}, oldsp), 300, () => {
				if (this.cryurl && doCry) {
					BattleSound.playEffect(this.cryurl);
				}
				this.$el.replaceWith($newEl);
				this.$el = $newEl;
				this.$el.animate(scene.pos({
					x: this.x,
					y: this.y,
					z: this.z,
					opacity: 1,
				}, sp), 300);
			});
			this.scene.wait(500);
		}

		this.scene.updateSidebar(pokemon.side);
		if (isPermanent) {
			this.resetStatbar(pokemon);
		} else {
			this.updateStatbar(pokemon);
		}
	}

	pokeEffect(id: ID) {
		if (id === 'protect' || id === 'magiccoat') {
			this.effects[id][0].anim({
				scale: 1.2,
				opacity: 1,
				time: 100,
			}).anim({
				opacity: .4,
				time: 300,
			});
		}
	}
	addEffect(id: ID, instant?: boolean) {
		if (id in this.effects) {
			this.pokeEffect(id);
			return;
		}
		const spriten = +this.isFrontSprite;
		if (id === 'substitute' || id === 'shedtail') {
			this.animSub(instant);
		} else if (id === 'leechseed') {
			const pos1 = {
				display: 'block',
				x: this.x - 30,
				y: this.y - 40,
				z: this.z,
				scale: .2,
				opacity: .6,
			};
			const pos2 = {
				display: 'block',
				x: this.x + 40,
				y: this.y - 35,
				z: this.z,
				scale: .2,
				opacity: .6,
			};
			const pos3 = {
				display: 'block',
				x: this.x + 20,
				y: this.y - 25,
				z: this.z,
				scale: .2,
				opacity: .6,
			};

			const leechseed1 = new Sprite(BattleEffects.energyball, pos1, this.scene);
			const leechseed2 = new Sprite(BattleEffects.energyball, pos2, this.scene);
			const leechseed3 = new Sprite(BattleEffects.energyball, pos3, this.scene);
			this.scene.$spritesFront[spriten].append(leechseed1.$el!);
			this.scene.$spritesFront[spriten].append(leechseed2.$el!);
			this.scene.$spritesFront[spriten].append(leechseed3.$el!);
			this.effects['leechseed'] = [leechseed1, leechseed2, leechseed3];
		} else if (id === 'sealing') {
 const seal = new Sprite(
	BattleEffects.protect,
	{display: 'block', x: this.x, y: this.y, z: this.behind(-15), opacity: 0.8},
	this.scene
 );
 seal.$el!.css({background: 'transparent', border: 'none'}).html('<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160"><ellipse cx="80" cy="100" rx="66" ry="40" fill="none" stroke="#a65aff" stroke-width="4"/><g fill="none" stroke="#d4a0ff" stroke-width="3" transform="rotate(-30 80 80)"><ellipse cx="30" cy="80" rx="14" ry="8"/><ellipse cx="52" cy="80" rx="14" ry="8"/><ellipse cx="74" cy="80" rx="14" ry="8"/><ellipse cx="96" cy="80" rx="14" ry="8"/><ellipse cx="118" cy="80" rx="14" ry="8"/></g></svg>').addClass('keystone-seal-ring');
 this.scene.$spritesFront[spriten].append(seal.$el!);
 this.effects[id] = [seal];
} else if (id === 'protect' || id === 'magiccoat') {
			const protect = new Sprite(BattleEffects.protect, {
				display: 'block',
				x: this.x,
				y: this.y,
				z: this.behind(-15),
				xscale: 1,
				yscale: 0,
				opacity: .1,
			}, this.scene);
			this.scene.$spritesFront[spriten].append(protect.$el!);
			this.effects[id] = [protect];
			protect.anim({
				opacity: .9,
				time: instant ? 0 : 400,
			}).anim({
				opacity: .4,
				time: instant ? 0 : 300,
			});
		}
	}

	removeEffect(id: ID, instant?: boolean) {
		if (id === 'formechange') this.removeTransform();
		if (id === 'substitute') this.animSubFade(instant);
		if (this.effects[id]) {
			for (const sprite of this.effects[id]) sprite.destroy();
			delete this.effects[id];
		}
	}
	clearEffects() {
		for (const id in this.effects) this.removeEffect(id as ID, true);
		this.animSubFade(true);
		this.removeTransform();
	}

	dogarsCheck(pokemon: Pokemon) {
		if (pokemon.side.isFar) return;

		if (pokemon.speciesForme === 'Koffing' && pokemon.name.match(/dogars/i)) {
			this.scene.setBgm(-1);
		} else if (this.scene.bgmNum === -1) {
			this.scene.rollBgm();
		}
	}

	// Statbar
	/////////////////////////////////////////////////////////////////////

	getClassForPosition(slot: number) {
		// DOUBLES: Slot0 -> left / Slot1 -> Right
		// TRIPLES: slot0 -> left / Slot1 -> Center / Slot2 -> Right
		const position = [
			' leftstatbar',
			this.scene.activeCount === 3 ? ' centerstatbar' : ' rightstatbar',
			' rightstatbar',
		];
		return position[slot];
	}

	getStatbarHTML(pokemon: Pokemon) {
		const doublesClass = this.scene.battle.gameType === 'doubles' ? ' doubles-statbar' : '';
		let buf =
			'<div class="statbar' +
			(this.isFrontSprite ? ' lstatbar' : ' rstatbar') +
			this.getClassForPosition(pokemon.slot) +
			doublesClass +
			'" style="display: none">';
		const ignoreNick = this.isFrontSprite && (this.scene.battle.ignoreOpponent || this.scene.battle.ignoreNicks);
		const displayName = BattleLog.escapeHTML(ignoreNick ? pokemon.speciesForme : pokemon.name);
		buf += `<strong><span class="statbar-name" title="${displayName}">${displayName}</span><span class="statbar-details">`;
		const gender = pokemon.gender;
		if (gender === 'M' || gender === 'F') {
			buf += ` <img src="${Dex.fxPrefix}gender-${gender.toLowerCase()}.png" alt="${gender}" width="7" height="10" class="pixelated" />`;
		}
		buf += (pokemon.level === 100 ? `` : ` <small>L${pokemon.level}</small>`);

		let symbol = '';
		if (pokemon.speciesForme.indexOf('-Mega') >= 0) symbol = 'mega';
		else if (pokemon.speciesForme === 'Kyogre-Primal') symbol = 'alpha';
		else if (pokemon.speciesForme === 'Groudon-Primal') symbol = 'omega';
		if (symbol) {
			buf += ` <img src="${Dex.resourcePrefix}sprites/misc/${symbol}.png" alt="${symbol}" style="vertical-align:text-bottom;" />`;
		}
		if (pokemon.terastallized) {
			buf += ` <img src="${Dex.resourcePrefix}sprites/types/Tera${pokemon.terastallized}.png" alt="Tera-${pokemon.terastallized}" style="vertical-align:text-bottom;" height="16" width="16" />`;
		}

		buf += `</span></strong><div class="hpbar"><div class="hptext"></div><div class="hptextborder"></div><div class="prevhp"><div class="hp"></div></div><div class="status"></div>`;
		buf += `</div>`;
		return buf;
	}

	resetStatbar(pokemon: Pokemon, startHidden?: boolean) {
		if (this.$statbar) {
			this.$statbar.remove();
			this.$statbar = null as any; // workaround for TS thinking $statbar is still null after `updateStatbar`
		}
		this.updateStatbar(pokemon, true);
		if (!startHidden && this.$statbar) {
			this.$statbar.css({
				display: 'block',
				left: this.statbarLeft,
				top: this.statbarTop,
				opacity: 1,
			});
		}
	}

	updateStatbarIfExists(pokemon: Pokemon, updatePrevhp?: boolean, updateHp?: boolean) {
		if (this.$statbar) {
			this.updateStatbar(pokemon, updatePrevhp, updateHp);
		}
	}

	updateStatbar(pokemon: Pokemon, updatePrevhp?: boolean, updateHp?: boolean) {
		if (!this.scene.animating) return;
		if (!pokemon.isActive()) {
			if (this.$statbar) this.$statbar.hide();
			return;
		}
		if (!this.$statbar) {
			this.$statbar = $(this.getStatbarHTML(pokemon));
			this.scene.$stat.append(this.$statbar);
			updatePrevhp = true;
		}
		let hpcolor;
		if (updatePrevhp || updateHp) {
			hpcolor = BattleScene.getHPColor(pokemon);
			let w = pokemon.hpWidth(150);
			let $hp = this.$statbar.find('.hp');
			$hp.css({
				width: w,
				'border-right-width': (w ? 1 : 0),
			});
			if (hpcolor === 'g') $hp.removeClass('hp-yellow hp-red');
			else if (hpcolor === 'y') $hp.removeClass('hp-red').addClass('hp-yellow');
			else $hp.addClass('hp-yellow hp-red');
			this.updateHPText(pokemon);
		}
		if (updatePrevhp) {
			let $prevhp = this.$statbar.find('.prevhp');
			$prevhp.css('width', pokemon.hpWidth(150) + 1);
			if (hpcolor === 'g') $prevhp.removeClass('prevhp-yellow prevhp-red');
			else if (hpcolor === 'y') $prevhp.removeClass('prevhp-red').addClass('prevhp-yellow');
			else $prevhp.addClass('prevhp-yellow prevhp-red');
		}
		let status = '';
		if (pokemon.status === 'brn') {
			status += '<span class="brn">BRN</span> ';
		} else if (pokemon.status === 'psn') {
			status += '<span class="psn">PSN</span> ';
		} else if (pokemon.status === 'tox') {
			status += '<span class="psn">TOX</span> ';
		} else if (pokemon.status === 'slp') {
			status += '<span class="slp">SLP</span> ';
		} else if (pokemon.status === 'par') {
			status += '<span class="par">PAR</span> ';
		} else if (pokemon.status === 'frz') {
			status += '<span class="frz">FRZ</span> ';
		}
		if (pokemon.terastallized) {
			status += `<img src="${Dex.resourcePrefix}sprites/types/${encodeURIComponent(pokemon.terastallized)}.png" alt="${pokemon.terastallized}" class="pixelated" /> `;
		} else if (pokemon.volatiles.typechange && pokemon.volatiles.typechange[1]) {
			const rks = rksTypeBadge(pokemon);
			status += rks;
			const types = rks ? [] : pokemon.volatiles.typechange[1].split('/');
			for (const type of types) {
				status += '<img src="' + Dex.resourcePrefix + 'sprites/types/' + encodeURIComponent(type) + '.png" alt="' + type + '" class="pixelated" /> ';
			}
		}
		if (pokemon.volatiles.typeadd) {
			const type = pokemon.volatiles.typeadd[1];
			status += '+<img src="' + Dex.resourcePrefix + 'sprites/types/' + type + '.png" alt="' + type + '" class="pixelated" /> ';
		}
		status += immutableBadge(pokemon);
		const crowded = Object.values(pokemon.boosts).filter(Boolean).length >= 3;
		for (const stat in pokemon.boosts) {
			if (pokemon.boosts[stat]) {
				const key = stat as BoostStatName;
				const label = pokemon.getBoost(key);
				const stages = pokemon.boosts[key]!;
				const direction = stages > 0 ? 'Raised' : 'Lowered';
				const value = Math.abs(stages);
				const title = label.replace('&times;', 'x').replace('&nbsp;', ' ');
				const help = direction + ' by ' + value + (value === 1 ? ' stage.' : ' stages.') +
					' This multiplier shows stat stages only.';
				const shortName = title.split(' ').pop()!.replace('Accuracy', 'Acc').replace('Evasion', 'Eva');
				const display = crowded ? (stages > 0 ? '+' : '−') + value + ' ' + shortName : label;
				status += '<span class="' + pokemon.getBoostType(key) + ' stat-stage has-tooltip" tabindex="0" data-tooltip="pressure"' +
					' aria-label="' + title + '" data-label="' + title + '" data-help="' + help + '">' + display + '</span> ';
			}
		}

		const incoming = pokemon.side.pendingAttacks?.[pokemon.slot];
		if (incoming) {
			const {id, due, power} = incoming;
			const label = id === 'writtenfate' ? 'Written Fate' : id === 'futuresight' ? 'Future Sight' :
				power === 60 ? 'Ill Omen' : 'Doom Desire';
			const effect = id === 'writtenfate' ? ' Ignores screens and Substitute against a burned target.' : '';
			const type = id === 'doomdesire' ? 'Steel' : 'Psychic';
			status += pressureBadge(id === 'doomdesire' ? 'steel' : 'mind', '&#10022;', label + ' T' + due,
				(due === pokemon.side.battle.turn ? 'Hits this turn. ' : 'Switching does not cancel it. ') +
				(power ? power + ' BP ' : '') + type + ' attack. Hits whoever occupies this position at the end of turn ' + due + '.' + effect,
				due === pokemon.side.battle.turn);
		}
		for (const [id, turns] of Object.entries(pokemon.side.pendingSlotEffects[pokemon.slot] || {})) {
			const healing = id === 'wish';
			const label = healing ? 'Wish' : 'Nostra';
			const title = (healing ? 'Wish healing' : "Nostra's Wish attack") + ' reaches this slot ' +
				(turns === 1 ? 'at the end of this turn.' : 'at the end of the next turn.');
			status += '<span class="' + (healing ? 'good' : 'bad') + '" title="' + BattleLog.escapeHTML(title) +
				'">' + (healing ? '&#9825; ' : '&#10022; ') + label + '&nbsp;' + turns + '</span> ';
		}
		if (pokemon.adaptation?.version === 2) {
			const memory = pokemon.adaptation;
			const points = Math.max(0, ...Object.values(memory.opponents).map(foe => foe.points));
			if (points && memory.active) {
				status += '<span class="good has-tooltip" tabindex="0" data-tooltip="pokemon|' + pokemon.side.n + '|' +
					pokemon.side.pokemon.indexOf(pokemon) + '"><span aria-hidden="true">&#8635;</span> ' +
					(points === 3 ? 'Adapted' : 'Cycle ' + points + '/3') + '</span> ';
			}
		} else if (pokemon.adaptation) {
			const count = Object.values(pokemon.adaptation.types || {}).filter(x => x.stage >= 3).length +
				Object.values(pokemon.adaptation.opponents || {}).filter(x => x.complete).length;
			status += '<span class="' + (pokemon.adaptation.active ? 'good' : 'neutral') +
				' has-tooltip" tabindex="0" data-tooltip="pokemon|' + pokemon.side.n + '|' + pokemon.side.pokemon.indexOf(pokemon) +
				'"><span aria-hidden="true">&#8635;</span> Adapted:&nbsp;' + count + (pokemon.adaptation.active ? '' : '&nbsp;(paused)') + '</span> ';
		}
		const meters: string[] = [];
		for (let i in pokemon.volatiles) {
		if (i === 'raid') {
			status = raidBadge(pokemon.volatiles[i][1], this.scene.battle.gameType === 'freeforall') + status;
			continue;
		}
		if (i === 'prepared') {
		const owners = (pokemon.volatiles.prepared[1] || []) as string[];
		status += '<span class="bad" title="' + BattleLog.escapeHTML('Prepared for: ' + owners.join(', ') + '. Only its owner can use this opening; ends when this foe switches.') + '">Prepared</span> ';
		continue;
		}
		if (i === 'hallowedheart') {
			const type = BattleLog.escapeHTML(String(pokemon.volatiles[i][1] || ''));
			status += '<span class="good" title="Hallowed Heart resists the next ' + type +
				' attack or blocks it if already resisted. Another damaging type replaces this one.">' +
				type + ' guard</span> ';
			continue;
		}
		if (i === 'gmaxchistrike') {
			status += PokemonSprite.chiStrikeBadge(pokemon.volatiles[i][1] || 1, pokemon.side.battle.gen);
			continue;
		}
		const expiry = pokemon.volatiles[i]?.[1]?.expiresTurn;
		if (expiry && ['firespin', 'desertsmark', 'barbedweb', 'swarmsnare'].includes(i)) {
				status += '<span class="bad" title="Binding ends after turn ' + expiry + '. Normal escape effects still apply.">' + BattleLog.escapeHTML(Dex.moves.get(i).name) + ' (ends T' + expiry + ')</span> ';
				continue;
			}
		const tag = PokemonSprite.getEffectTag(i, pokemon);
		if (tag?.includes('class="pressure-badge') && ![
			'ingrain', 'embargo', 'courtmark', 'hunted', 'sirenswrath', 'sirensveil', 'motherguard', 'snarevine', 'powershift', 'roaroftime',
		].includes(i)) {
			meters.push(tag);
		} else {
			status += tag;
		}
		}
		status += PokemonSprite.combineMeters(meters);
		for (let i in pokemon.turnstatuses) {
			if (i === 'roost' && !pokemon.getTypeList().includes('Flying')) continue;
			status += PokemonSprite.getEffectTag(i);
		}
		for (let i in pokemon.movestatuses) {
			status += PokemonSprite.getEffectTag(i);
		}
		const statusbar = this.$statbar.find('.status');
		statusbar.html(status);
		const bar = statusbar[0];
		if (bar?.childElementCount > 1) {
			// Measure once the new bar has been shown, including after seeking a replay.
			const first = bar.firstElementChild;
			requestAnimationFrame(() => {
				if (bar.isConnected && first === bar.firstElementChild) PokemonSprite.fitBadges(bar);
			});
		}
	}

	private static fitBadges(bar: HTMLElement) {
		// Keep two lines plus the G-Max barrier. Reserve room for a single details button.
		const barrier = bar.querySelector('.raid-barrier') ? 8 : 0;
		if (bar.offsetHeight <= 35 + barrier && bar.scrollWidth <= bar.clientWidth) return;
		const limit = bar.clientWidth - 32;
		const badges = Array.from(bar.children) as HTMLElement[];
		const hidden = badges.filter(badge => {
			if (badge.matches('.raid-barrier, .raid-badge')) return false;
			return badge.scrollWidth > badge.offsetWidth + 1 || badge.offsetTop >= 34 + barrier ||
				(badge.offsetTop >= 14 + barrier && badge.offsetLeft + badge.offsetWidth > limit);
		});
		if (!hidden.length) return;
		const lines = hidden.map(badge => {
			const name = badge.dataset.label || badge.textContent?.trim() || badge.getAttribute('alt') || 'Effect';
			const detail = badge.dataset.help ? [badge.dataset.next, badge.dataset.help].filter(Boolean).join(' ') :
				badge.title || badge.getAttribute('aria-label') || 'Active';
			return [name, detail];
		});
		const more = document.createElement('button');
		more.type = 'button';
		more.className = 'pressure-badge pressure-steel has-tooltip status-more';
		more.dataset.tooltip = 'voices';
		more.dataset.ownheight = '1';
		more.dataset.label = 'More effects';
		more.dataset.lines = JSON.stringify(lines);
		more.setAttribute('aria-label', 'More effects: ' + lines.map(line => line[0]).join(', '));
		more.textContent = '+' + hidden.length;
		for (const badge of hidden) badge.remove();
		bar.appendChild(more);
	}

	private static chiStrikeBadge(layers: number, gen = 9) {
		if (gen >= 9 && layers === 1) {
			return pressureBadge('forge', '✦', 'Crit +1',
				'G-Max Chi Strike raises crit rate by one stage until switching. Repeated uses do not stack.');
		}
		return pressureBadge('forge', '✦', 'Crit +' + layers,
			'G-Max Chi Strike raised your critical-hit ratio by ' + layers + (layers === 1 ? ' stage.' : ' stages.') +
			' Caps at +3. Switching clears the boost.', layers === 3);
	}

	private static combineMeters(tags: string[]) {
		if (tags.length < 2) return tags.join('');
		const labels: string[] = [];
		const rows: string[][] = [];
		let ready = false;
		const read = (tag: string, key: string) => (new RegExp(' ' + key + '="([^"]*)"').exec(tag)?.[1] || '')
			.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
			.replace(/&amp;/g, '&');
		for (const tag of tags) {
			const label = read(tag, 'data-label');
			const spoken = read(tag, 'aria-label');
			if (!label || !spoken) return tags.join('');
			const charged = tag.includes('pressure-ready');
			ready = ready || charged;
			const symbol = tag.includes('data-tooltip="voices"') ? '▤' :
				/<b aria-hidden="true">([^<]+)<\/b>/.exec(tag)?.[1]?.replace(/&#(\d+);/g,
					(_, code) => String.fromCodePoint(Number(code))) || label.split(' ')[0];
			const progress = charged ? '✓' : spoken.match(/\b\d+\/\d+\b/)?.[0] || '';
			labels.push(symbol + (progress ? ' ' + progress : ''));
			rows.push([label, spoken.startsWith(label) ? spoken.slice(label.length).trim() : spoken]);
		}
		return '<button type="button" class="pressure-badge has-tooltip pressure-mind' + (ready ? ' pressure-ready' : '') +
			'" data-tooltip="voices" data-ownheight="1" data-label="Active effects" data-lines="' +
			BattleLog.escapeHTML(JSON.stringify(rows)) + '" aria-label="' +
			BattleLog.escapeHTML(rows.map(row => row.join(' ')).join('. ')) + '">' +
			BattleLog.escapeHTML(labels.join(' · ')) + '</button> ';
	}
	private static getEffectTag(id: string, pokemon?: Pokemon) {
		if (id === 'powershift') {
			const full = pokemon?.volatiles?.powershift?.[1];
			return pressureBadge('mind', '⇄', 'Power Shift', full ?
				'Attack and Defense are swapped, as are Sp. Atk and Sp. Def.' : 'Attack and Defense are swapped.');
		}
		const technique = pokemon?.volatiles?.technique?.[1];
		if (id === 'embargo') {
			const until = Number(pokemon?.volatiles.embargo?.[1]?.expiresTurn);
			return pressureBadge('ravager', '&#8856;', 'Embargo' + (until ? ' T' + until : ''),
				'The held item is disabled' + (until ? ' through the end of turn ' + until : '') + '. Switching clears Embargo.');
		}
		if (id === 'ingrain') {
			const battle = pokemon?.side?.battle;
			const field = battle?.pseudoWeather.map(state => battle.getTerrainId(state[0])).find(Boolean) || '';
			const stage = Number(/^flowergarden([1-5])$/.exec(field)?.[1]) || 0;
			const caustic = field === 'corrosiveterrain' || field === 'swampterrain';
			const poisoned = caustic && !pokemon?.getTypeList().some(type => type === 'Poison' || type === 'Steel');
			const rate = stage >= 4 ? '1/4' : stage >= 2 || field === 'forestterrain' || field === 'grassyterrain' ? '1/8' : '1/16';
			return pressureBadge(poisoned ? 'ravager' : 'leaf', '&#9752;', 'Ingrain',
				(poisoned ? 'Loses ' : 'Restores ') + rate + ' max HP each turn. Grounded and rooted against forced switches.');
		}
		if (id === 'verdictready' && pokemon && pokemon.hasKnownAbilityEffect('sacrededge' as ID)) {
			const attack = pokemon.side.battle.gameType === 'freeforall' ?
				'Your next slice hits every foe once with spread damage.' : 'Your next eligible slice hits twice with Dual Wield.';
			return pressureBadge('steel', '⚔', 'Verdict Ready', attack +
				' Bypasses screens and defensive boosts, clears positive stages on damaged foes, heals 1/4 HP once and renews your guard.', true);
		}
		if (id === 'technique') return techniqueBadge(technique || {});
		if (technique?.kind === 'infinity' &&
			['infinityready', 'limitlessready', 'limitlessphysical', 'limitlessspecial'].includes(id)) return '';
		if (id === 'colourlesscourt') return courtBadge(pokemon?.volatiles?.colourlesscourt?.[1] || {}, familyField(pokemon));
		if (id === 'fallensmile') return smileBadge(pokemon?.volatiles?.fallensmile?.[1] || {});
		if (id === 'borrowedvoices') {
			const state = pokemon?.volatiles?.borrowedvoices?.[1];
			if (!state) return '';
			// Old public replays sent the hidden role on the disguise. Keep the state for replace.
			if (!state.origin && state.role && pokemon?.speciesForme &&
				!Object.values(pokemon.getSpecies().abilities).some(name => toID(name) === state.role)) return '';
			return voiceBadge(state, pokemon?.side?.battle?.gameType === 'doubles', familyField(pokemon) === 'newworldterrain');
		}
		const stage = revisionStages.indexOf(id) + 1;
		if (stage) return revisionBadge(stage, pokemon);
		if (id === 'heroanswer' || id === 'heropriority') {
			if (revisionStages.some(key => pokemon?.volatiles?.[key])) return '';
			if (id === 'heroanswer' && pokemon?.volatiles?.heropriority) return '';
			const priority = id === 'heropriority';
			return pressureBadge('mind', '⚔', priority ? 'Priority +1' : 'Counter', heroCounterHelp(priority), true);
		}
		if (id === 'forbiddenknowledgecharge' || id === 'forbiddenknowledgeready') return '';
		if (id === 'revisiontoll') {
			if (revisionStages.some(key => pokemon?.volatiles?.[key])) return '';
			return pressureBadge('mind', '✎', 'PP+1', 'The next enemy attack on a member costs 1 extra PP. Does not stack with Pressure.');
		}
		if (pokemon?.volatiles?.sanctuaryguard && (id === 'paradiseguard' || id === 'frostguard')) return '';
		if (pokemon?.volatiles &&
			['sanctuaryguard', 'paradiseguard'].includes(id) &&
			revisionStages.some(key => pokemon.volatiles[key])) return '';
		if ((id === 'limitlessphysical' || id === 'limitlessspecial') && pokemon?.getSpecies().id === 'metagrossmega') {
			return pressureBadge('mind', '∞', 'Limitless', 'Charging. Infinity is not active yet.', false, '', true);
		}
		if (pokemon && (id === 'frenzycharge' || id === 'frenzyready') && pokemon.getSpecies().id === 'weavilemega') {
			const ready = id === 'frenzyready';
			return pressureBadge('forge', '◆', ready ? 'Frenzy' : 'Frenzy 1/2',
				'Feeding Frenzy adds a 50-power adaptive Dark hit that blocks healing for 3 turns.', ready,
				ready ? 'Damage a foe to release it.' : 'One more charge readies Feeding Frenzy.');
		}
		if (pokemon && ['obsessioncharge', 'obsessionguard', 'thegreatfire'].includes(id)) {
			const species = pokemon.getSpecies().id;
			if (species === 'houndoommega' || species === 'houndoomvoidmega') {
				if (id === 'thegreatfire') {
					return pressureBadge('forge', '♦', 'Great Fire',
						greatFireHelp + 'Fire gains STAB and 30% power. Attacks ignore positive defenses. Foes lose 1/16 HP or 1/8 if burned. ' +
						'Only Last Smile can heal you. Hit an already burned foe to skip your 1/16 HP loss. A KO against you burns the attacker.', true);
				}
				const guard = id === 'obsessionguard';
				const field = species === 'houndoomvoidmega' ? 'sun or New World' : 'sun';
				return pressureBadge('forge', '♦', guard ? 'Obsession 2/3' : 'Obsession 1/3',
					'Solo. Each foe hit or burned builds Obsession. One extra per turn on a hit in ' + field + '.', false,
					guard ? 'Take 25% less damage. Next charge starts The Great Fire for 3 turns.' :
						'Next charge reduces incoming attack damage by 25%.');
			}
		}
		let effect = PokemonSprite.statusTable[id];
		if (typeof effect === 'string') return effect;
		if (effect === null) return PokemonSprite.statusTable[id] = '';
		if (effect === undefined) {
			let label = `[[${id}]]`;
			if (Dex.species.get(id).exists) {
				label = Dex.species.get(id).name;
			} else if (Dex.items.get(id).exists) {
				label = Dex.items.get(id).name;
			} else if (Dex.moves.get(id).exists) {
				label = Dex.moves.get(id).name;
			} else if (Dex.abilities.get(id).exists) {
				label = Dex.abilities.get(id).name;
			}
			effect = [label, 'neutral'];
		}
		const title = id === 'laserfocus' ? ` title="${BattleLog.escapeHTML(Dex.moves.get(id).desc)}"` : '';
		return (PokemonSprite.statusTable[id] =
			`<span class="${effect[1]}"${title}>${effect[0].replace(/ /g, '&nbsp;')}</span> `);
	}

	updateHPText(pokemon: Pokemon) {
		if (!this.$statbar) return;
		let $hptext = this.$statbar.find('.hptext');
		let $hptextborder = this.$statbar.find('.hptextborder');
		if (pokemon.maxhp === 48 || this.scene.battle.hardcoreMode && pokemon.maxhp === 100) {
			$hptext.hide();
			$hptextborder.hide();
		} else if (this.scene.battle.hardcoreMode) {
			$hptext.html(pokemon.hp + '/');
			$hptext.show();
			$hptextborder.show();
		} else {
			$hptext.html(pokemon.hpWidth(100) + '%');
			$hptext.show();
			$hptextborder.show();
		}
	}
}

// par: -webkit-filter:  sepia(100%) hue-rotate(373deg) saturate(592%);
//      -webkit-filter:  sepia(100%) hue-rotate(22deg) saturate(820%) brightness(29%);
// psn: -webkit-filter:  sepia(100%) hue-rotate(618deg) saturate(285%);
// brn: -webkit-filter:  sepia(100%) hue-rotate(311deg) saturate(469%);
// slp: -webkit-filter:  grayscale(100%);
// frz: -webkit-filter:  sepia(100%) hue-rotate(154deg) saturate(759%) brightness(23%);

// @ts-ignore
Object.assign($.easing, {
	ballisticUp(x: number, t: number, b: number, c: number, d: number) {
		return -3 * x * x + 4 * x;
	},
	ballisticDown(x: number, t: number, b: number, c: number, d: number) {
		x = 1 - x;
		return 1 - (-3 * x * x + 4 * x);
	},
	quadUp(x: number, t: number, b: number, c: number, d: number) {
		x = 1 - x;
		return 1 - (x * x);
	},
	quadDown(x: number, t: number, b: number, c: number, d: number) {
		return x * x;
	},
});

interface AnimData {
	anim(scene: BattleScene, args: PokemonSprite[]): void;
	prepareAnim?(scene: BattleScene, args: PokemonSprite[]): void;
	residualAnim?(scene: BattleScene, args: PokemonSprite[]): void;
}
export type AnimTable = {[k: string]: AnimData};

const BattleEffects: {[k: string]: SpriteData} = {
	wisp: {
		url: 'wisp.png',
		w: 100, h: 100,
	},
	poisonwisp: {
		url: 'poisonwisp.png',
		w: 100, h: 100,
	},
	waterwisp: {
		url: 'waterwisp.png',
		w: 100, h: 100,
	},
	mudwisp: {
		url: 'mudwisp.png',
		w: 100, h: 100,
	},
	blackwisp: {
		url: 'blackwisp.png',
		w: 100, h: 100,
	},
	fireball: {
		url: 'fireball.png',
		w: 64, h: 64,
	},
	bluefireball: {
		url: 'bluefireball.png',
		w: 64, h: 64,
	},
	icicle: {
		url: 'icicle.png', // http://opengameart.org/content/icicle-spell
		w: 80, h: 60,
	},
	pinkicicle: {
		url: 'icicle-pink.png', // http://opengameart.org/content/icicle-spell, recolored by Kalalokki
		w: 80, h: 60,
	},
	lightning: {
		url: 'lightning.png', // by Pokemon Showdown user SailorCosmos
		w: 41, h: 229,
	},
	rocks: {
		url: 'rocks.png', // Pokemon Online - Gilad
		w: 100, h: 100,
	},
	rock1: {
		url: 'rock1.png', // Pokemon Online - Gilad
		w: 64, h: 80,
	},
	rock2: {
		url: 'rock2.png', // Pokemon Online - Gilad
		w: 66, h: 72,
	},
	rock3: {
		url: 'rock3.png', // by Pokemon Showdown user SailorCosmos
		w: 66, h: 72,
	},
	leaf1: {
		url: 'leaf1.png',
		w: 32, h: 26,
	},
	leaf2: {
		url: 'leaf2.png',
		w: 40, h: 26,
	},
	bone: {
		url: 'bone.png',
		w: 29, h: 29,
	},
	caltrop: {
		url: 'caltrop.png', // by Pokemon Showdown user SailorCosmos
		w: 80, h: 80,
	},
	greenmetal1: {
		url: 'greenmetal1.png', // by Pokemon Showdown user Kalalokki
		w: 45, h: 45,
	},
	greenmetal2: {
		url: 'greenmetal2.png', // by Pokemon Showdown user Kalalokki
		w: 45, h: 45,
	},
	poisoncaltrop: {
		url: 'poisoncaltrop.png', // by Pokemon Showdown user SailorCosmos
		w: 80, h: 80,
	},
	shadowball: {
		url: 'shadowball.png',
		w: 100, h: 100,
	},
	energyball: {
		url: 'energyball.png',
		w: 100, h: 100,
	},
	electroball: {
		url: 'electroball.png',
		w: 100, h: 100,
	},
	mistball: {
		url: 'mistball.png',
		w: 100, h: 100,
	},
	iceball: {
		url: 'iceball.png',
		w: 100, h: 100,
	},
	flareball: {
		url: 'flareball.png',
		w: 100, h: 100,
	},
	moon: {
		url: 'moon.png', // by Kalalokki
		w: 100, h: 100,
	},
	pokeball: {
		url: 'pokeball.png',
		w: 24, h: 24,
	},
	fist: {
		url: 'fist.png', // by Pokemon Showdown user SailorCosmos
		w: 55, h: 49,
	},
	fist1: {
		url: 'fist1.png',
		w: 49, h: 55,
	},
	foot: {
		url: 'foot.png', // by Pokemon Showdown user SailorCosmos
		w: 50, h: 75,
	},
	topbite: {
		url: 'topbite.png',
		w: 108, h: 64,
	},
	bottombite: {
		url: 'bottombite.png',
		w: 108, h: 64,
	},
	web: {
		url: 'web.png', // by Pokemon Showdown user SailorCosmos
		w: 120, h: 122,
	},
	leftclaw: {
		url: 'leftclaw.png',
		w: 44, h: 60,
	},
	rightclaw: {
		url: 'rightclaw.png',
		w: 44, h: 60,
	},
	leftslash: {
		url: 'leftslash.png', // by Pokemon Showdown user Modeling Clay
		w: 57, h: 56,
	},
	rightslash: {
		url: 'rightslash.png', // by Pokemon Showdown user Modeling Clay
		w: 57, h: 56,
	},
	leftchop: {
		url: 'leftchop.png', // by Pokemon Showdown user SailorCosmos
		w: 100, h: 130,
	},
	rightchop: {
		url: 'rightchop.png', // by Pokemon Showdown user SailorCosmos
		w: 100, h: 130,
	},
	angry: {
		url: 'angry.png', // by Pokemon Showdown user SailorCosmos
		w: 30, h: 30,
	},
	heart: {
		url: 'heart.png', // by Pokemon Showdown user SailorCosmos
		w: 30, h: 30,
	},
	pointer: {
		url: 'pointer.png', // by Pokemon Showdown user SailorCosmos
		w: 100, h: 100,
	},
	sword: {
		url: 'sword.png', // by Pokemon Showdown user SailorCosmos
		w: 48, h: 100,
	},
	impact: {
		url: 'impact.png', // by Pokemon Showdown user SailorCosmos
		w: 127, h: 119,
	},
	stare: {
		url: 'stare.png',
		w: 100, h: 35,
	},
	shine: {
		url: 'shine.png', // by Smogon user Jajoken
		w: 127, h: 119,
	},
	feather: {
		url: 'feather.png', // Ripped from http://www.clker.com/clipart-black-and-white-feather.html
		w: 100, h: 38,
	},
	shell: {
		url: 'shell.png', // by Smogon user Jajoken
		w: 100, h: 91.5,
	},
	petal: {
		url: 'petal.png', // by Smogon user Jajoken
		w: 60, h: 60,
	},
	gear: {
		url: 'gear.png', // by Smogon user Jajoken
		w: 100, h: 100,
	},
	alpha: {
		url: 'alpha.png', // Ripped from Pokemon Global Link
		w: 80, h: 80,
	},
	omega: {
		url: 'omega.png', // Ripped from Pokemon Global Link
		w: 80, h: 80,
	},
	rainbow: {
		url: 'rainbow.png',
		w: 128, h: 128,
	},
	zsymbol: {
		url: 'z-symbol.png', // From http://froggybutt.deviantart.com/art/Pokemon-Z-Move-symbol-633125033
		w: 150, h: 100,
	},
	ultra: {
		url: 'ultra.png', // by Pokemon Showdown user Modeling Clay
		w: 113, h: 165,
	},
	hitmark: {
		url: 'hitmarker.png', // by Pokemon Showdown user Ridaz
		w: 100, h: 100,
	},
	protect: {
		rawHTML: '<div class="turnstatus-protect" style="display:none;position:absolute" />',
		w: 100, h: 70,
	},
	auroraveil: {
		rawHTML: '<div class="sidecondition-auroraveil" style="display:none;position:absolute" />',
		w: 100, h: 50,
	},
	atlantiswall: {
		rawHTML: '<div class="sidecondition-atlantiswall" style="display:none;position:absolute" />',
		w: 100, h: 50,
	},
	reflect: {
		rawHTML: '<div class="sidecondition-reflect" style="display:none;position:absolute" />',
		w: 100, h: 50,
	},
	safeguard: {
		rawHTML: '<div class="sidecondition-safeguard" style="display:none;position:absolute" />',
		w: 100, h: 50,
	},
	lightscreen: {
		rawHTML: '<div class="sidecondition-lightscreen" style="display:none;position:absolute" />',
		w: 100, h: 50,
	},
	mist: {
		rawHTML: '<div class="sidecondition-mist" style="display:none;position:absolute" />',
		w: 100, h: 50,
	},
};
(() => {
	if (!window.Dex || !Dex.resourcePrefix) return;
	for (const id in BattleEffects) {
		if (!BattleEffects[id].url) continue;
		BattleEffects[id].url = Dex.fxPrefix + BattleEffects[id].url;
	}
})();
const BattleBackdropsThree = [
	'bg-gen3.png',
	'bg-gen3-cave.png',
	'bg-gen3-ocean.png',
	'bg-gen3-sand.png',
	'bg-gen3-forest.png',
	'bg-gen3-arena.png',
];
const BattleBackdropsFour = [
	'bg-gen4.png',
	'bg-gen4-cave.png',
	'bg-gen4-snow.png',
	'bg-gen4-indoors.png',
	'bg-gen4-water.png',
];
const BattleBackdropsFive = [
	'bg-beach.png',
	'bg-beachshore.png',
	'bg-desert.png',
	'bg-meadow.png',
	'bg-thunderplains.png',
	'bg-city.png',
	'bg-earthycave.png',
	'bg-mountain.png',
	'bg-volcanocave.png',
	'bg-dampcave.png',
	'bg-forest.png',
	'bg-river.png',
	'bg-deepsea.png',
	'bg-icecave.png',
	'bg-route.png',
];
const BattleBackdrops = [
	'bg-aquacordetown.jpg',
	'bg-beach.jpg',
	'bg-city.jpg',
	'bg-dampcave.jpg',
	'bg-darkbeach.jpg',
	'bg-darkcity.jpg',
	'bg-darkmeadow.jpg',
	'bg-deepsea.jpg',
	'bg-desert.jpg',
	'bg-earthycave.jpg',
	'bg-elite4drake.jpg',
	'bg-forest.jpg',
	'bg-icecave.jpg',
	'bg-leaderwallace.jpg',
	'bg-library.jpg',
	'bg-meadow.jpg',
	'bg-orasdesert.jpg',
	'bg-orassea.jpg',
	'bg-skypillar.jpg',
];

export const BattleOtherAnims: AnimTable = {
	hitmark: {
		anim(scene, [attacker]) {
			scene.showEffect('hitmark', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 1,
			}, {
				opacity: 0.5,
				time: 250,
			}, 'linear', 'fade');
		},
	},
	attack: {
		anim(scene, [attacker, defender]) {
			scene.showEffect('wisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.1,
				opacity: 1,
			}, {
				x: defender.x,
				y: defender.y,
				z: defender.behind(40),
				scale: 1,
				opacity: 0.5,
			}, 'linear');
		},
	},
	contactattack: {
		anim(scene, [attacker, defender]) {
			attacker.anim({
				x: defender.x,
				y: defender.y + 80,
				z: defender.behind(-30),
				time: 400,
			}, 'ballistic');
			attacker.anim({
				x: defender.x,
				y: defender.y + 5,
				z: defender.z,
				time: 100,
			});
			attacker.anim({
				time: 500,
			}, 'ballistic2Back');
			defender.delay(450);
			defender.anim({
				z: defender.behind(20),
				time: 100,
			}, 'swing');
			defender.anim({
				time: 300,
			}, 'swing');
			scene.wait(500);
		},
	},
	xattack: {
		anim(scene, [attacker, defender]) {
			scene.showEffect('wisp', {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				scale: 0,
				opacity: 1,
				time: 400,
			}, {
				x: defender.leftof(-20),
				y: defender.y,
				z: defender.behind(20),
				scale: 3,
				opacity: 0,
				time: 700,
			}, 'linear');
			scene.showEffect('wisp', {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				scale: 0,
				opacity: 1,
				time: 700,
			}, {
				x: defender.leftof(-20),
				y: defender.y,
				z: defender.behind(20),
				scale: 3,
				opacity: 0,
				time: 1000,
			}, 'linear');
			defender.delay(480);
			defender.anim({
				z: defender.behind(20),
				time: 100,
			}, 'swing');
			defender.anim({
				time: 200,
			}, 'swing');
			defender.anim({
				z: defender.behind(20),
				time: 100,
			}, 'swing');
			defender.anim({
				time: 300,
			}, 'swing');
			attacker.anim({
				x: defender.leftof(-30),
				y: defender.y + 80,
				z: defender.behind(-30),
				time: 400,
			}, 'ballistic');
			attacker.anim({
				x: defender.leftof(30),
				y: defender.y + 5,
				z: defender.z,
				time: 100,
			});
			attacker.anim({
				x: defender.leftof(30),
				y: defender.y + 80,
				z: defender.behind(-30),
				time: 200,
			}, 'ballisticUp');
			attacker.anim({
				x: defender.leftof(-30),
				y: defender.y + 5,
				z: defender.z,
				time: 100,
			});
			attacker.anim({
				time: 500,
			}, 'ballistic2Back');
		},
	},
	slashattack: {
		anim(scene, [attacker, defender]) {
			attacker.anim({
				x: defender.x,
				y: defender.y + 80,
				z: defender.behind(-30),
				time: 400,
			}, 'ballistic');
			attacker.anim({
				x: defender.x,
				y: defender.y + 5,
				z: defender.z,
				time: 100,
			});
			attacker.anim({
				time: 500,
			}, 'ballistic2Back');
			defender.delay(450);
			defender.anim({
				z: defender.behind(20),
				time: 100,
			}, 'swing');
			defender.anim({
				time: 300,
			}, 'swing');

			scene.showEffect('rightslash', {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				scale: 1,
				opacity: 1,
				time: 500,
			}, {
				scale: 3,
				opacity: 0,
				time: 800,
			}, 'linear', 'fade');
		},
	},
	clawattack: {
		anim(scene, [attacker, defender]) {
			attacker.anim({
				x: defender.leftof(-30),
				y: defender.y + 80,
				z: defender.behind(-30),
				time: 400,
			}, 'ballistic');
			attacker.anim({
				x: defender.leftof(30),
				y: defender.y + 5,
				z: defender.z,
				time: 100,
			});
			attacker.anim({
				x: defender.leftof(30),
				y: defender.y + 80,
				z: defender.behind(-30),
				time: 200,
			}, 'ballisticUp');
			attacker.anim({
				x: defender.leftof(-30),
				y: defender.y + 5,
				z: defender.z,
				time: 100,
			});
			attacker.anim({
				time: 500,
			}, 'ballistic2Back');
			defender.delay(450);
			defender.anim({
				z: defender.behind(20),
				time: 100,
			}, 'swing');
			defender.anim({
				time: 200,
			}, 'swing');
			defender.anim({
				z: defender.behind(20),
				time: 100,
			}, 'swing');
			defender.anim({
				time: 300,
			}, 'swing');

			scene.showEffect('leftclaw', {
				x: defender.x - 20,
				y: defender.y + 20,
				z: defender.z,
				scale: 0,
				opacity: 1,
				time: 400,
			}, {
				x: defender.x - 20,
				y: defender.y + 20,
				z: defender.z,
				scale: 3,
				opacity: 0,
				time: 700,
			}, 'linear', 'fade');
			scene.showEffect('leftclaw', {
				x: defender.x - 20,
				y: defender.y - 20,
				z: defender.z,
				scale: 0,
				opacity: 1,
				time: 400,
			}, {
				x: defender.x - 20,
				y: defender.y - 20,
				z: defender.z,
				scale: 3,
				opacity: 0,
				time: 700,
			}, 'linear', 'fade');
			scene.showEffect('rightclaw', {
				x: defender.x + 20,
				y: defender.y + 20,
				z: defender.z,
				scale: 0,
				opacity: 1,
				time: 700,
			}, {
				x: defender.x + 20,
				y: defender.y + 20,
				z: defender.z,
				scale: 3,
				opacity: 0,
				time: 1000,
			}, 'linear', 'fade');
			scene.showEffect('rightclaw', {
				x: defender.x + 20,
				y: defender.y - 20,
				z: defender.z,
				scale: 0,
				opacity: 1,
				time: 700,
			}, {
				x: defender.x + 20,
				y: defender.y - 20,
				z: defender.z,
				scale: 3,
				opacity: 0,
				time: 1000,
			}, 'linear', 'fade');
		},
	},
	punchattack: {
		anim(scene, [attacker, defender]) {
			scene.showEffect('wisp', {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				scale: 0,
				opacity: 1,
				time: 400,
			}, {
				x: defender.leftof(-20),
				y: defender.y,
				z: defender.behind(20),
				scale: 3,
				opacity: 0,
				time: 700,
			}, 'linear');
			scene.showEffect('wisp', {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				scale: 0,
				opacity: 1,
				time: 500,
			}, {
				x: defender.leftof(-20),
				y: defender.y,
				z: defender.behind(20),
				scale: 3,
				opacity: 0,
				time: 800,
			}, 'linear');
			scene.showEffect('fist', {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				scale: 1,
				opacity: 1,
				time: 400,
			}, {
				x: defender.leftof(-20),
				y: defender.y,
				z: defender.behind(20),
				scale: 2,
				opacity: 0,
				time: 800,
			}, 'linear');
			attacker.anim({
				x: defender.leftof(20),
				y: defender.y,
				z: defender.behind(-20),
				time: 400,
			}, 'ballistic2Under');
			attacker.anim({
				x: defender.x,
				y: defender.y,
				z: defender.z,
				time: 50,
			});
			attacker.anim({
				time: 500,
			}, 'ballistic2');
			defender.delay(425);
			defender.anim({
				x: defender.leftof(-15),
				y: defender.y,
				z: defender.behind(15),
				time: 50,
			}, 'swing');
			defender.anim({
				time: 300,
			}, 'swing');
		},
	},
	bite: {
		anim(scene, [attacker, defender]) {
			scene.showEffect('topbite', {
				x: defender.x,
				y: defender.y + 50,
				z: defender.z,
				scale: 0.5,
				opacity: 0,
				time: 370,
			}, {
				x: defender.x,
				y: defender.y + 10,
				z: defender.z,
				scale: 0.5,
				opacity: 1,
				time: 500,
			}, 'linear', 'fade');
			scene.showEffect('bottombite', {
				x: defender.x,
				y: defender.y - 50,
				z: defender.z,
				scale: 0.5,
				opacity: 0,
				time: 370,
			}, {
				x: defender.x,
				y: defender.y - 10,
				z: defender.z,
				scale: 0.5,
				opacity: 1,
				time: 500,
			}, 'linear', 'fade');
		},
	},
	kick: {
		anim(scene, [attacker, defender]) {
			scene.showEffect('foot', {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				scale: 1,
				opacity: 1,
				time: 400,
			}, {
				x: defender.x,
				y: defender.y - 20,
				z: defender.behind(15),
				scale: 2,
				opacity: 0,
				time: 800,
			}, 'linear');
		},
	},
	fastattack: {
		anim(scene, [attacker, defender]) {
			scene.showEffect('wisp', {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				scale: 0,
				opacity: 0.5,
				time: 260,
			}, {
				scale: 2,
				opacity: 0,
				time: 560,
			}, 'linear');
			scene.showEffect('wisp', {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				scale: 0,
				opacity: 0.5,
				time: 310,
			}, {
				scale: 2,
				opacity: 0,
				time: 610,
			}, 'linear');
			scene.showEffect(attacker.sp, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				opacity: 0.3,
				time: 50,
			}, {
				x: defender.x,
				y: defender.y,
				z: defender.behind(70),
				time: 350,
			}, 'accel', 'fade');
			scene.showEffect(attacker.sp, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				opacity: 0.3,
				time: 100,
			}, {
				x: defender.x,
				y: defender.y,
				z: defender.behind(70),
				time: 400,
			}, 'accel', 'fade');
			attacker.anim({
				x: defender.x,
				y: defender.y,
				z: defender.behind(70),
				time: 300,
				opacity: 0.5,
			}, 'accel');
			attacker.anim({
				x: defender.x,
				y: defender.x,
				z: defender.behind(100),
				opacity: 0,
				time: 100,
			}, 'linear');
			attacker.anim({
				x: attacker.x,
				y: attacker.y,
				z: attacker.behind(70),
				opacity: 0,
				time: 1,
			}, 'linear');
			attacker.anim({
				opacity: 1,
				time: 500,
			}, 'decel');
			defender.delay(260);
			defender.anim({
				z: defender.behind(30),
				time: 100,
			}, 'swing');
			defender.anim({
				time: 300,
			}, 'swing');
		},
	},
	fastanimattack: {
		anim(scene, [attacker, defender]) {
			attacker.anim({
				z: attacker.behind(-70),
				time: 50,
				opacity: 1,
			}, 'decel');
			attacker.anim({
				opacity: 1,
				time: 150,
			}, 'accel');
			defender.anim({
				z: defender.behind(30),
				time: 70,
			}, 'decel');
			defender.anim({
				time: 170,
			}, 'accel');
		},
	},
	fastanimspecial: {
		anim(scene, [attacker, defender]) {
			scene.showEffect('shadowball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.8,
				time: 0,
			}, {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				time: 100,
			}, 'decel');
			scene.showEffect('shadowball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.8,
				time: 70,
			}, {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				time: 170,
			}, 'decel');
			defender.anim({
				z: defender.behind(30),
				time: 70,
			}, 'decel');
			defender.anim({
				time: 170,
			}, 'accel');
		},
	},
	fastanimself: {
		anim(scene, [attacker, defender]) {
			attacker.anim({
				scale: 1.5,
				time: 50,
			}, 'decel');
			attacker.anim({
				time: 170,
			}, 'accel');
		},
	},
	sneakattack: {
		anim(scene, [attacker, defender]) {
			attacker.anim({
				x: attacker.leftof(-20),
				y: attacker.y,
				z: attacker.behind(-20),
				opacity: 0,
				time: 200,
			}, 'linear');
			attacker.anim({
				x: defender.x,
				y: defender.y,
				z: defender.behind(-120),
				opacity: 0,
				time: 1,
			}, 'linear');
			attacker.anim({
				x: defender.x,
				y: defender.y,
				z: defender.behind(40),
				opacity: 1,
				time: 250,
			}, 'linear');
			attacker.anim({
				x: defender.x,
				y: defender.y,
				z: defender.behind(-5),
				opacity: 0,
				time: 300,
			}, 'linear');
			attacker.anim({
				opacity: 0,
				time: 1,
			}, 'linear');
			attacker.anim({
				time: 300,
				opacity: 1,
			}, 'linear');
			defender.delay(330);
			defender.anim({
				z: defender.behind(20),
				time: 100,
			}, 'swing');
			defender.anim({
				time: 300,
			}, 'swing');
		},
	},
	spinattack: {
		anim(scene, [attacker, defender]) {
			attacker.anim({
				x: defender.x,
				y: defender.y + 60,
				z: defender.behind(-30),
				time: 400,
			}, 'ballistic2');
			attacker.anim({
				x: defender.x,
				y: defender.y + 5,
				z: defender.z,
				time: 100,
			});
			attacker.anim({
				time: 500,
			}, 'ballistic2');
			defender.delay(450);
			defender.anim({
				z: defender.behind(20),
				time: 100,
			}, 'swing');
			defender.anim({
				time: 300,
			}, 'swing');
			scene.wait(500);
		},
	},
	bound: {
		anim(scene, [attacker]) {
			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y + 15,
				z: attacker.z,
				scale: 0.7,
				xscale: 2,
				opacity: 0.3,
				time: 0,
			}, {
				scale: 0.4,
				xscale: 1,
				opacity: 0.1,
				time: 500,
			}, 'decel', 'fade');
			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y - 5,
				z: attacker.z,
				scale: 0.7,
				xscale: 2,
				opacity: 0.3,
				time: 50,
			}, {
				scale: 0.4,
				xscale: 1,
				opacity: 0.1,
				time: 550,
			}, 'decel', 'fade');
			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y - 20,
				z: attacker.z,
				scale: 0.7,
				xscale: 2,
				opacity: 0.3,
				time: 100,
			}, {
				scale: 0.4,
				xscale: 1,
				opacity: 0.1,
				time: 600,
			}, 'decel', 'fade');
			attacker.anim({
				y: attacker.y + 15,
				z: attacker.behind(10),
				yscale: 1.3,
				time: 200,
			}, 'swing');
			attacker.anim({
				time: 200,
			}, 'swing');
			attacker.delay(25);
			attacker.anim({
				x: attacker.leftof(-10),
				y: attacker.y + 15,
				z: attacker.behind(5),
				yscale: 1.3,
				time: 200,
			}, 'swing');
			attacker.anim({
				time: 200,
			}, 'swing');
		},
	},
	selfstatus: {
		anim(scene, [attacker]) {
			scene.showEffect('wisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 2,
				opacity: 0.2,
				time: 0,
			}, {
				scale: 0,
				opacity: 1,
				time: 300,
			}, 'linear');
			scene.showEffect('wisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 2,
				opacity: 0.2,
				time: 200,
			}, {
				scale: 0,
				opacity: 1,
				time: 500,
			}, 'linear');
		},
	},
	lightstatus: {
		anim(scene, [attacker]) {
			scene.showEffect('electroball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 2,
				opacity: 0.1,
				time: 0,
			}, {
				scale: 0,
				opacity: 0.5,
				time: 600,
			}, 'linear');
		},
	},
	chargestatus: {
		anim(scene, [attacker]) {
			scene.showEffect('electroball', {
				x: attacker.x - 60,
				y: attacker.y + 40,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 0,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 300,
			}, 'linear', 'fade');
			scene.showEffect('electroball', {
				x: attacker.x + 60,
				y: attacker.y - 5,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 100,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 300,
			}, 'linear', 'fade');
			scene.showEffect('electroball', {
				x: attacker.x - 30,
				y: attacker.y + 60,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 100,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 400,
			}, 'linear', 'fade');
			scene.showEffect('electroball', {
				x: attacker.x + 20,
				y: attacker.y - 50,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 100,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 400,
			}, 'linear', 'fade');
			scene.showEffect('electroball', {
				x: attacker.x - 70,
				y: attacker.y - 50,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 200,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 500,
			}, 'linear', 'fade');
		},
	},
	heal: {
		anim(scene, [attacker]) {
			scene.showEffect('iceball', {
				x: attacker.x + 30,
				y: attacker.y + 5,
				z: attacker.z,
				scale: 0.1,
				opacity: 0.7,
				time: 200,
			}, {
				x: attacker.x + 40,
				y: attacker.y + 10,
				opacity: 0,
				time: 600,
			}, 'accel');
			scene.showEffect('iceball', {
				x: attacker.x - 30,
				y: attacker.y - 10,
				z: attacker.z,
				scale: 0.1,
				opacity: 0.7,
				time: 300,
			}, {
				x: attacker.x - 40,
				y: attacker.y - 20,
				opacity: 0,
				time: 700,
			}, 'accel');
			scene.showEffect('iceball', {
				x: attacker.x + 15,
				y: attacker.y + 10,
				z: attacker.z,
				scale: 0.1,
				opacity: 0.7,
				time: 400,
			}, {
				x: attacker.x + 25,
				y: attacker.y + 20,
				opacity: 0,
				time: 800,
			}, 'accel');
			scene.showEffect('iceball', {
				x: attacker.x - 15,
				y: attacker.y - 30,
				z: attacker.z,
				scale: 0.1,
				opacity: 0.7,
				time: 500,
			}, {
				x: attacker.x - 25,
				y: attacker.y - 40,
				opacity: 0,
				time: 900,
			}, 'accel');
		},
	},
	shiny: {
		anim(scene, [attacker]) {
			scene.backgroundEffect('#000000', 800, 0.3, 100);
			scene.showEffect('shine', {
				x: attacker.x + 5,
				y: attacker.y + 20,
				z: attacker.z,
				scale: 0.1,
				opacity: 0.7,
				time: 450,
			}, {
				y: attacker.y + 35,
				opacity: 0,
				time: 675,
			}, 'decel');
			scene.showEffect('shine', {
				x: attacker.x + 15,
				y: attacker.y + 20,
				z: attacker.z,
				scale: 0.2,
				opacity: 0.7,
				time: 475,
			}, {
				x: attacker.x + 25,
				y: attacker.y + 30,
				opacity: 0,
				time: 700,
			}, 'decel');
			scene.showEffect('shine', {
				x: attacker.x - 15,
				y: attacker.y + 20,
				z: attacker.z,
				scale: 0.2,
				opacity: 0.7,
				time: 500,
			}, {
				x: attacker.x - 25,
				y: attacker.y + 30,
				opacity: 0,
				time: 725,
			}, 'decel');
			scene.showEffect('shine', {
				x: attacker.x - 20,
				y: attacker.y + 5,
				z: attacker.z,
				scale: 0.2,
				opacity: 0.7,
				time: 550,
			}, {
				x: attacker.x - 30,
				y: attacker.y - 5,
				opacity: 0,
				time: 775,
			}, 'decel');
			scene.showEffect('shine', {
				x: attacker.x + 15,
				y: attacker.y + 10,
				z: attacker.z,
				scale: 0.2,
				opacity: 0.7,
				time: 650,
			}, {
				x: attacker.x + 35,
				y: attacker.y - 5,
				opacity: 0,
				time: 875,
			}, 'decel');
			scene.showEffect('shine', {
				x: attacker.x + 5,
				y: attacker.y - 5,
				z: attacker.z,
				scale: 0.2,
				opacity: 0.7,
				time: 675,
			}, {
				y: attacker.y - 20,
				opacity: 0,
				time: 900,
			}, 'decel');
		},
	},
	flight: {
		anim(scene, [attacker, defender]) {
			attacker.anim({
				x: attacker.leftof(-200),
				y: attacker.y + 80,
				z: attacker.z,
				opacity: 0,
				time: 350,
			}, 'accel');
			attacker.anim({
				x: defender.leftof(-200),
				y: defender.y + 80,
				z: defender.z,
				time: 1,
			}, 'linear');
			attacker.anim({
				x: defender.x,
				y: defender.y,
				z: defender.z,
				opacity: 1,
				time: 350,
			}, 'accel');
			scene.showEffect('wisp', {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				scale: 0,
				opacity: 0.5,
				time: 700,
			}, {
				scale: 2,
				opacity: 0,
				time: 900,
			}, 'linear');
			attacker.anim({
				x: defender.leftof(100),
				y: defender.y - 40,
				z: defender.z,
				opacity: 0,
				time: 175,
			});
			attacker.anim({
				x: attacker.x,
				y: attacker.y + 40,
				z: attacker.behind(40),
				time: 1,
			});
			attacker.anim({
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				time: 250,
			}, 'decel');
			defender.delay(700);
			defender.anim({
				z: defender.behind(20),
				time: 100,
			}, 'swing');
			defender.anim({
				time: 300,
			}, 'swing');
		},
	},
	shake: {
		anim(scene, [attacker]) {
			attacker.anim({x: attacker.x - 10, time: 200});
			attacker.anim({x: attacker.x + 10, time: 300});
			attacker.anim({x: attacker.x, time: 200});
		},
	},
	dance: {
		anim(scene, [attacker]) {
			attacker.anim({x: attacker.x - 10});
			attacker.anim({x: attacker.x + 10});
			attacker.anim({x: attacker.x});
		},
	},
	consume: {
		anim(scene, [defender]) {
			scene.showEffect('wisp', {
				x: defender.leftof(-25),
				y: defender.y + 40,
				z: defender.behind(-20),
				scale: 0.5,
				opacity: 1,
			}, {
				x: defender.leftof(-15),
				y: defender.y + 35,
				z: defender.z,
				scale: 0,
				opacity: 0.2,
				time: 500,
			}, 'swing', 'fade');

			defender.delay(400);
			defender.anim({
				y: defender.y + 5,
				yscale: 1.1,
				time: 200,
			}, 'swing');
			defender.anim({
				time: 200,
			}, 'swing');
			defender.anim({
				y: defender.y + 5,
				yscale: 1.1,
				time: 200,
			}, 'swing');
			defender.anim({
				time: 200,
			}, 'swing');
		},
	},
	leech: {
		anim(scene, [attacker, defender]) {
			scene.showEffect('energyball', {
				x: defender.x - 30,
				y: defender.y - 40,
				z: defender.z,
				scale: 0.2,
				opacity: 0.7,
				time: 0,
			}, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				time: 500,
				opacity: 0.1,
			}, 'ballistic2', 'fade');
			scene.showEffect('energyball', {
				x: defender.x + 40,
				y: defender.y - 35,
				z: defender.z,
				scale: 0.2,
				opacity: 0.7,
				time: 50,
			}, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				time: 550,
				opacity: 0.1,
			}, 'linear', 'fade');
			scene.showEffect('energyball', {
				x: defender.x + 20,
				y: defender.y - 25,
				z: defender.z,
				scale: 0.2,
				opacity: 0.7,
				time: 100,
			}, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				time: 600,
				opacity: 0.1,
			}, 'ballistic2Under', 'fade');
		},
	},
	drain: {
		anim(scene, [attacker, defender]) {
			scene.showEffect('energyball', {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				scale: 0.6,
				opacity: 0.6,
				time: 0,
			}, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				time: 500,
				opacity: 0,
			}, 'ballistic2');
			scene.showEffect('energyball', {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				scale: 0.6,
				opacity: 0.6,
				time: 50,
			}, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				time: 550,
				opacity: 0,
			}, 'linear');
			scene.showEffect('energyball', {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				scale: 0.6,
				opacity: 0.6,
				time: 100,
			}, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				time: 600,
				opacity: 0,
			}, 'ballistic2Under');
		},
	},
	hydroshot: {
		anim(scene, [attacker, defender]) {
			scene.showEffect('waterwisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.4,
				opacity: 0.3,
			}, {
				x: defender.x + 10,
				y: defender.y + 5,
				z: defender.behind(30),
				scale: 1,
				opacity: 0.6,
			}, 'decel', 'explode');
			scene.showEffect('waterwisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.4,
				opacity: 0.3,
				time: 75,
			}, {
				x: defender.x - 10,
				y: defender.y - 5,
				z: defender.behind(30),
				scale: 1,
				opacity: 0.6,
			}, 'decel', 'explode');
			scene.showEffect('waterwisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.4,
				opacity: 0.3,
				time: 150,
			}, {
				x: defender.x,
				y: defender.y + 5,
				z: defender.behind(30),
				scale: 1,
				opacity: 0.6,
			}, 'decel', 'explode');
		},
	},
	sound: {
		anim(scene, [attacker]) {
			scene.showEffect('wisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0,
				opacity: 0.7,
				time: 0,
			}, {
				z: attacker.behind(-50),
				scale: 5,
				opacity: 0,
				time: 400,
			}, 'linear');
			scene.showEffect('wisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0,
				opacity: 0.7,
				time: 150,
			}, {
				z: attacker.behind(-50),
				scale: 5,
				opacity: 0,
				time: 600,
			}, 'linear');
			scene.showEffect('wisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0,
				opacity: 0.7,
				time: 300,
			}, {
				z: attacker.behind(-50),
				scale: 5,
				opacity: 0,
				time: 800,
			}, 'linear');
		},
	},
	gravity: {
		anim(scene, [attacker]) {
			attacker.anim({
				y: attacker.y - 20,
				yscale: 0.5,
				time: 300,
			}, 'decel');
			attacker.delay(200);
			attacker.anim({
				time: 300,
			});
		},
	},
	futuresighthit: {
		anim(scene, [defender]) {
			scene.backgroundEffect('#AA44BB', 250, 0.6);
			scene.backgroundEffect('#AA44FF', 250, 0.6, 400);
			defender.anim({
				scale: 1.2,
				time: 100,
			});
			defender.anim({
				scale: 1,
				time: 100,
			});
			defender.anim({
				scale: 1.4,
				time: 150,
			});
			defender.anim({
				scale: 1,
				time: 150,
			});
			scene.wait(700);
		},
	},
	doomdesirehit: {
		anim(scene, [defender]) {
			scene.backgroundEffect('#ffffff', 600, 0.6);
			scene.showEffect('fireball', {
				x: defender.x + 40,
				y: defender.y,
				z: defender.z,
				scale: 0,
				opacity: 0.6,
			}, {
				scale: 6,
				opacity: 0,
			}, 'linear');
			scene.showEffect('fireball', {
				x: defender.x - 40,
				y: defender.y - 20,
				z: defender.z,
				scale: 0,
				opacity: 0.6,
				time: 150,
			}, {
				scale: 6,
				opacity: 0,
			}, 'linear');
			scene.showEffect('fireball', {
				x: defender.x + 10,
				y: defender.y + 20,
				z: defender.z,
				scale: 0,
				opacity: 0.6,
				time: 300,
			}, {
				scale: 6,
				opacity: 0,
			}, 'linear');

			defender.delay(100);
			defender.anim({
				x: defender.x - 30,
				time: 75,
			});
			defender.anim({
				x: defender.x + 30,
				time: 100,
			});
			defender.anim({
				x: defender.x - 30,
				time: 100,
			});
			defender.anim({
				x: defender.x + 30,
				time: 100,
			});
			defender.anim({
				x: defender.x,
				time: 100,
			});
		},
	},
	itemoff: {
		anim(scene, [defender]) {
			scene.showEffect('pokeball', {
				x: defender.x,
				y: defender.y,
				z: defender.z,
				scale: 1,
				opacity: 1,
			}, {
				x: defender.x,
				y: defender.y + 40,
				z: defender.behind(70),
				opacity: 0,
				time: 400,
			}, 'ballistic2');
		},
	},
	anger: {
		anim(scene, [attacker]) {
			scene.showEffect('angry', {
				x: attacker.x + 20,
				y: attacker.y + 20,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 0,
			}, {
				scale: 1,
				opacity: 1,
				time: 300,
			}, 'ballistic2Under', 'fade');
			scene.showEffect('angry', {
				x: attacker.x - 20,
				y: attacker.y + 10,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 100,
			}, {
				scale: 1,
				opacity: 1,
				time: 400,
			}, 'ballistic2Under', 'fade');
			scene.showEffect('angry', {
				x: attacker.x,
				y: attacker.y + 40,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 200,
			}, {
				scale: 1,
				opacity: 1,
				time: 500,
			}, 'ballistic2Under', 'fade');
		},
	},
	bidecharge: {
		anim(scene, [attacker]) {
			scene.showEffect('wisp', {
				x: attacker.x + 30,
				y: attacker.y,
				z: attacker.z,
				scale: 1,
				opacity: 1,
				time: 0,
			}, {
				y: attacker.y + 60,
				opacity: 0.2,
				time: 400,
			}, 'linear', 'fade');
			scene.showEffect('wisp', {
				x: attacker.x - 30,
				y: attacker.y,
				z: attacker.z,
				scale: 1,
				opacity: 1,
				time: 100,
			}, {
				y: attacker.y + 60,
				opacity: 0.2,
				time: 500,
			}, 'linear', 'fade');
			scene.showEffect('wisp', {
				x: attacker.x + 15,
				y: attacker.y,
				z: attacker.z,
				scale: 1,
				opacity: 1,
				time: 200,
			}, {
				y: attacker.y + 60,
				opacity: 0.2,
				time: 600,
			}, 'linear', 'fade');
			scene.showEffect('wisp', {
				x: attacker.x - 15,
				y: attacker.y,
				z: attacker.z,
				scale: 1,
				opacity: 1,
				time: 300,
			}, {
				y: attacker.y + 60,
				opacity: 0.2,
				time: 700,
			}, 'linear', 'fade');

			attacker.anim({
				x: attacker.x - 2.5,
				time: 75,
			}, 'swing');
			attacker.anim({
				x: attacker.x + 2.5,
				time: 75,
			}, 'swing');
			attacker.anim({
				x: attacker.x - 2.5,
				time: 75,
			}, 'swing');
			attacker.anim({
				x: attacker.x + 2.5,
				time: 75,
			}, 'swing');
			attacker.anim({
				x: attacker.x - 2.5,
				time: 75,
			}, 'swing');
			attacker.anim({
				time: 100,
			}, 'accel');
		},
	},
	bideunleash: {
		anim(scene, [attacker]) {
			scene.showEffect('fireball', {
				x: attacker.x + 40,
				y: attacker.y,
				z: attacker.z,
				scale: 0,
				opacity: 0.6,
			}, {
				scale: 6,
				opacity: 0,
			}, 'linear');
			scene.showEffect('fireball', {
				x: attacker.x - 40,
				y: attacker.y - 20,
				z: attacker.z,
				scale: 0,
				opacity: 0.6,
				time: 150,
			}, {
				scale: 6,
				opacity: 0,
			}, 'linear');
			scene.showEffect('fireball', {
				x: attacker.x + 10,
				y: attacker.y + 20,
				z: attacker.z,
				scale: 0,
				opacity: 0.6,
				time: 300,
			}, {
				scale: 6,
				opacity: 0,
			}, 'linear');

			attacker.anim({
				x: attacker.x - 30,
				time: 75,
			});
			attacker.anim({
				x: attacker.x + 30,
				time: 100,
			});
			attacker.anim({
				x: attacker.x - 30,
				time: 100,
			});
			attacker.anim({
				x: attacker.x + 30,
				time: 100,
			});
			attacker.anim({
				x: attacker.x - 30,
				time: 100,
			});
			attacker.anim({
				x: attacker.x + 30,
				time: 100,
			});
			attacker.anim({
				x: attacker.x,
				time: 100,
			});
		},
	},
	spectralthiefboost: {
		anim(scene, [attacker, defender]) {
			scene.backgroundEffect('linear-gradient(#000000 30%, #440044', 1400, 0.5);
			scene.showEffect('shadowball', {
				x: defender.x,
				y: defender.y - 30,
				z: defender.z,
				scale: 0.5,
				xscale: 0.5,
				yscale: 1,
				opacity: 0.5,
			}, {
				scale: 2,
				xscale: 4,
				opacity: 0.1,
				time: 400,
			}, 'decel', 'fade');
			scene.showEffect('poisonwisp', {
				x: defender.x,
				y: defender.y - 25,
				z: defender.z,
				scale: 1,
			}, {
				x: defender.x + 50,
				scale: 3,
				xscale: 3.5,
				opacity: 0.3,
				time: 500,
			}, 'linear', 'fade');
			scene.showEffect('poisonwisp', {
				x: defender.x,
				y: defender.y - 25,
				z: defender.z,
				scale: 1,
			}, {
				x: defender.x - 50,
				scale: 3,
				xscale: 3.5,
				opacity: 0.3,
				time: 500,
			}, 'linear', 'fade');
			scene.showEffect('shadowball', {
				x: defender.x + 35,
				y: defender.y,
				z: defender.z,
				opacity: 0.4,
				scale: 0.25,
				time: 50,
			}, {
				y: defender.y - 40,
				opacity: 0,
				time: 300,
			}, 'accel');
			scene.showEffect('shadowball', {
				x: defender.x - 35,
				y: defender.y,
				z: defender.z,
				opacity: 0.4,
				scale: 0.25,
				time: 100,
			}, {
				y: defender.y - 40,
				opacity: 0,
				time: 350,
			}, 'accel');
			scene.showEffect('shadowball', {
				x: defender.x + 15,
				y: defender.y,
				z: defender.z,
				opacity: 0.4,
				scale: 0.5,
				time: 150,
			}, {
				y: defender.y - 40,
				opacity: 0,
				time: 400,
			}, 'accel');
			scene.showEffect('shadowball', {
				x: defender.x + 15,
				y: defender.y,
				z: defender.z,
				opacity: 0.4,
				scale: 0.25,
				time: 200,
			}, {
				y: defender.y - 40,
				opacity: 0,
				time: 450,
			}, 'accel');

			scene.showEffect('poisonwisp', {
				x: defender.x - 50,
				y: defender.y - 40,
				z: defender.z,
				scale: 2,
				opacity: 0.3,
				time: 300,
			}, {
				x: attacker.x - 50,
				y: attacker.y - 40,
				z: attacker.z,
				time: 900,
			}, 'decel', 'fade');
			scene.showEffect('poisonwisp', {
				x: defender.x - 50,
				y: defender.y - 40,
				z: defender.z,
				scale: 2,
				opacity: 0.3,
				time: 400,
			}, {
				x: attacker.x - 50,
				y: attacker.y - 40,
				z: attacker.z,
				time: 900,
			}, 'decel', 'fade');
			scene.showEffect('poisonwisp', {
				x: defender.x,
				y: defender.y - 40,
				z: defender.z,
				scale: 2,
				opacity: 0.3,
				time: 450,
			}, {
				x: attacker.x,
				y: attacker.y - 40,
				z: attacker.z,
				time: 950,
			}, 'decel', 'fade');

			scene.showEffect('shadowball', {
				x: attacker.x,
				y: attacker.y - 30,
				z: attacker.z,
				scale: 0,
				xscale: 0.5,
				yscale: 1,
				opacity: 0.5,
				time: 750,
			}, {
				scale: 2,
				xscale: 4,
				opacity: 0.1,
				time: 1200,
			}, 'decel', 'fade');

			scene.showEffect('shadowball', {
				x: attacker.x + 35,
				y: attacker.y - 40,
				z: attacker.z,
				opacity: 0.4,
				scale: 0.25,
				time: 750,
			}, {
				y: attacker.y,
				opacity: 0,
				time: 1000,
			}, 'decel');
			scene.showEffect('shadowball', {
				x: attacker.x - 35,
				y: attacker.y - 40,
				z: attacker.z,
				opacity: 1,
				scale: 0.25,
				time: 800,
			}, {
				y: attacker.y,
				opacity: 0,
				time: 1150,
			}, 'decel');
			scene.showEffect('shadowball', {
				x: attacker.x + 15,
				y: attacker.y - 40,
				z: attacker.z,
				opacity: 1,
				scale: 0.25,
				time: 950,
			}, {
				y: attacker.y,
				opacity: 0,
				time: 1200,
			}, 'decel');
			scene.showEffect('shadowball', {
				x: attacker.x + 15,
				y: attacker.y - 40,
				z: attacker.z,
				opacity: 1,
				scale: 0.25,
				time: 1000,
			}, {
				y: attacker.y,
				opacity: 0,
				time: 1350,
			}, 'decel');

			scene.showEffect('poisonwisp', {
				x: attacker.x,
				y: attacker.y - 25,
				z: attacker.z,
				scale: 2,
				opacity: 1,
				time: 750,
			}, {
				x: attacker.x + 75,
				opacity: 0.3,
				time: 1200,
			}, 'linear', 'fade');
			scene.showEffect('poisonwisp', {
				x: attacker.x,
				y: attacker.y - 25,
				z: attacker.z,
				scale: 2,
				opacity: 1,
				time: 750,
			}, {
				x: attacker.x - 75,
				opacity: 0.3,
				time: 1200,
			}, 'linear', 'fade');

			defender.anim({
				x: defender.x - 15,
				time: 75,
			});
			defender.anim({
				x: defender.x + 15,
				time: 100,
			});
			defender.anim({
				x: defender.x - 15,
				time: 100,
			});
			defender.anim({
				x: defender.x + 15,
				time: 100,
			});
			defender.anim({
				x: defender.x - 15,
				time: 100,
			});
			defender.anim({
				x: defender.x + 15,
				time: 100,
			});
			defender.anim({
				x: defender.x,
				time: 100,
			});
		},
	},
	schoolingin: {
		anim(scene, [attacker]) {
			scene.backgroundEffect('#0000DD', 600, 0.2);
			scene.showEffect('wisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 2.5,
				opacity: 1,
			}, {
				scale: 3,
				time: 600,
			}, 'linear', 'explode');
			scene.showEffect('waterwisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 3,
				opacity: 0.3,
			}, {
				scale: 3.25,
				time: 600,
			}, 'linear', 'explode');

			scene.showEffect('iceball', {
				x: attacker.leftof(200),
				y: attacker.y + 40,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
			}, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				opacity: 0,
				time: 200,
			}, 'ballistic', 'fade');
			scene.showEffect('iceball', {
				x: attacker.leftof(-140),
				y: attacker.y - 60,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 100,
			}, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				opacity: 0,
				time: 300,
			}, 'ballistic2Under', 'fade');
			scene.showEffect('iceball', {
				x: attacker.leftof(-140),
				y: attacker.y + 50,
				z: attacker.behind(170),
				scale: 0.5,
				opacity: 0.5,
				time: 200,
			}, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				opacity: 0,
				time: 400,
			}, 'ballistic2', 'fade');
			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y + 30,
				z: attacker.behind(-250),
				scale: 0.5,
				opacity: 0.5,
				time: 200,
			}, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				opacity: 0,
				time: 500,
			}, 'ballistic', 'fade');
			scene.showEffect('iceball', {
				x: attacker.leftof(240),
				y: attacker.y - 80,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 300,
			}, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				opacity: 0,
				time: 600,
			}, 'ballistic2Under');
		},
	},
	schoolingout: {
		anim(scene, [attacker]) {
			scene.backgroundEffect('#0000DD', 600, 0.2);
			scene.showEffect('wisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 3,
				opacity: 1,
			}, {
				scale: 2,
				time: 600,
			}, 'linear', 'explode');
			scene.showEffect('waterwisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 3.25,
				opacity: 0.3,
			}, {
				scale: 2.5,
				time: 600,
			}, 'linear', 'explode');

			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 0,
			}, {
				x: attacker.leftof(200),
				y: attacker.y + 40,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 200,
			}, 'ballistic', 'fade');
			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 0,
				time: 100,
			}, {
				x: attacker.leftof(-140),
				y: attacker.y - 60,
				z: attacker.z,
				opacity: 0.5,
				time: 300,
			}, 'ballistic2Under', 'fade');
			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 0,
				time: 200,
			}, {
				x: attacker.leftof(-140),
				y: attacker.y + 50,
				z: attacker.behind(170),
				opacity: 0.5,
				time: 400,
			}, 'ballistic2', 'fade');
			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 0,
				time: 200,
			}, {
				x: attacker.x,
				y: attacker.y + 30,
				z: attacker.behind(-250),
				opacity: 0.5,
				time: 500,
			}, 'ballistic', 'fade');
			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 0,
				time: 300,
			}, {
				x: attacker.leftof(240),
				y: attacker.y - 80,
				z: attacker.z,
				opacity: 0.5,
				time: 600,
			}, 'ballistic2Under');
		},
	},
	primalalpha: {
		anim(scene, [attacker]) {
			scene.backgroundEffect('#0000DD', 500, 0.4);
			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 2,
				opacity: 0.2,
				time: 0,
			}, {
				scale: 0.5,
				opacity: 1,
				time: 300,
			}, 'linear', 'fade');
			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 1,
				time: 300,
			}, {
				scale: 4,
				opacity: 0,
				time: 700,
			}, 'linear', 'fade');
			scene.showEffect('shadowball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 300,
			}, {
				scale: 5,
				opacity: 0,
				time: 600,
			}, 'linear', 'fade');
			scene.showEffect('alpha', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 1,
				time: 300,
			}, {
				scale: 2.5,
				opacity: 0,
				time: 600,
			}, 'decel');
		},
	},
	primalomega: {
		anim(scene, [attacker]) {
			scene.backgroundEffect('linear-gradient(#390000 30%, #B84038)', 500, 0.4);
			scene.showEffect('flareball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 2,
				opacity: 0.2,
				time: 0,
			}, {
				scale: 0.5,
				opacity: 1,
				time: 300,
			}, 'linear', 'fade');
			scene.showEffect('flareball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 1,
				time: 300,
			}, {
				scale: 4,
				opacity: 0,
				time: 700,
			}, 'linear', 'fade');
			scene.showEffect('shadowball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 300,
			}, {
				scale: 5,
				opacity: 0,
				time: 600,
			}, 'linear', 'fade');
			scene.showEffect('omega', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 1,
				time: 300,
			}, {
				scale: 2.5,
				opacity: 0,
				time: 600,
			}, 'decel');
		},
	},
	megaevo: {
		anim(scene, [attacker]) {
			scene.backgroundEffect('#835BA5', 500, 0.6);
			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 2,
				opacity: 0.2,
				time: 0,
			}, {
				scale: 0.5,
				opacity: 1,
				time: 300,
			}, 'linear', 'fade');
			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 1,
				time: 300,
			}, {
				scale: 4,
				opacity: 0,
				time: 700,
			}, 'linear', 'fade');
			scene.showEffect('mistball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 300,
			}, {
				scale: 5,
				opacity: 0,
				time: 600,
			}, 'linear', 'fade');
			scene.showEffect('rainbow', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 1,
				time: 300,
			}, {
				scale: 5,
				opacity: 0,
				time: 600,
			}, 'linear', 'fade');
		},
	},
	zpower: {
		anim(scene, [attacker]) {
			scene.backgroundEffect('linear-gradient(#000000 20%, #0000DD)', 1800, 0.4);
			scene.showEffect('electroball', {
				x: attacker.x - 60,
				y: attacker.y + 40,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 0,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 300,
			}, 'linear', 'fade');
			scene.showEffect('electroball', {
				x: attacker.x + 60,
				y: attacker.y - 5,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 100,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 300,
			}, 'linear', 'fade');
			scene.showEffect('electroball', {
				x: attacker.x - 30,
				y: attacker.y + 60,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 100,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 400,
			}, 'linear', 'fade');
			scene.showEffect('electroball', {
				x: attacker.x + 20,
				y: attacker.y - 50,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 100,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 400,
			}, 'linear', 'fade');
			scene.showEffect('electroball', {
				x: attacker.x - 70,
				y: attacker.y - 50,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 200,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 500,
			}, 'linear', 'fade');
			scene.showEffect('zsymbol', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.7,
				opacity: 1,
				time: 500,
			}, {
				scale: 1,
				opacity: 0.5,
				time: 800,
			}, 'decel', 'explode');
			scene.showEffect(attacker.sp, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				opacity: 0.3,
				time: 800,
			}, {
				y: attacker.y + 20,
				scale: 2,
				opacity: 0,
				time: 1200,
			}, 'accel');
			scene.showEffect(attacker.sp, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				opacity: 0.3,
				time: 1000,
			}, {
				y: attacker.y + 20,
				scale: 2,
				opacity: 0,
				time: 1400,
			}, 'accel');
			scene.showEffect(attacker.sp, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				opacity: 0.3,
				time: 1200,
			}, {
				y: attacker.y + 20,
				scale: 2,
				opacity: 0,
				time: 1600,
			}, 'accel');
		},
	},
	powerconstruct: {
		anim(scene, [attacker]) {
			let xf = [1, -1, 1, -1];
			let yf = [1, -1, -1, 1];
			let xf2 = [1, 0, -1, 0];
			let yf2 = [0, 1, 0, -1];

			scene.backgroundEffect('#000000', 1000, 0.7);
			for (let i = 0; i < 4; i++) {
				scene.showEffect('energyball', {
					x: attacker.x + 150 * xf[i],
					y: attacker.y - 50,
					z: attacker.z + 70 * yf[i],
					scale: 0.1,
					xscale: 0.5,
					opacity: 0.4,
				}, {
					x: attacker.x,
					y: attacker.y - 50,
					z: attacker.z,
					scale: 0.3,
					xscale: 0.8,
					opacity: 0,
					time: 500,
				}, 'decel', 'fade');
				scene.showEffect('energyball', {
					x: attacker.x + 200 * xf2[i],
					y: attacker.y - 50,
					z: attacker.z + 90 * yf2[i],
					scale: 0.1,
					xscale: 0.5,
					opacity: 0.4,
				}, {
					x: attacker.x,
					y: attacker.y - 50,
					z: attacker.z,
					scale: 0.3,
					xscale: 0.8,
					opacity: 0,
					time: 500,
				}, 'decel', 'fade');

				scene.showEffect('energyball', {
					x: attacker.x + 50 * xf[i],
					y: attacker.y - 50,
					z: attacker.z + 100 * yf[i],
					scale: 0.1,
					xscale: 0.5,
					opacity: 0.4,
					time: 200,
				}, {
					x: attacker.x,
					y: attacker.y - 50,
					z: attacker.z,
					scale: 0.3,
					xscale: 0.8,
					opacity: 0,
					time: 500,
				}, 'decel', 'fade');
				scene.showEffect('energyball', {
					x: attacker.x + 100 * xf2[i],
					y: attacker.y - 50,
					z: attacker.z + 90 * yf2[i],
					scale: 0.1,
					xscale: 0.5,
					opacity: 0.4,
					time: 200,
				}, {
					x: attacker.x,
					y: attacker.y - 50,
					z: attacker.z,
					scale: 0.3,
					xscale: 0.8,
					opacity: 0,
					time: 500,
				}, 'decel', 'fade');
			}
			scene.showEffect('energyball', {
				x: attacker.x,
				y: attacker.y - 25,
				z: attacker.z,
				scale: 3,
				opacity: 0,
				time: 50,
			}, {
				scale: 1,
				opacity: 0.8,
				time: 300,
			}, 'linear', 'fade');
			scene.showEffect('energyball', {
				x: attacker.x,
				y: attacker.y - 25,
				z: attacker.z,
				scale: 3.5,
				opacity: 0,
				time: 150,
			}, {
				scale: 1.5,
				opacity: 1,
				time: 350,
			}, 'linear', 'fade');
			scene.showEffect('energyball', {
				x: attacker.x,
				y: attacker.y - 25,
				z: attacker.z,
				scale: 0.5,
				opacity: 1,
				time: 200,
			}, {
				scale: 3,
				opacity: 0,
				time: 600,
			}, 'linear', 'fade');
			scene.showEffect('wisp', {
				x: attacker.x,
				y: attacker.y - 25,
				z: attacker.z,
				scale: 1,
				opacity: 0.6,
				time: 100,
			}, {
				scale: 3.5,
				opacity: 0.8,
				time: 500,
			}, 'linear', 'explode');
		},
	},
	ultraburst: {
		anim(scene, [attacker]) {
			scene.backgroundEffect('#000000', 600, 0.5);
			scene.backgroundEffect('#ffffff', 500, 1, 550);
			scene.showEffect('wisp', {
				x: attacker.x - 60,
				y: attacker.y + 40,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 0,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 150,
			}, 'linear', 'fade');
			scene.showEffect('wisp', {
				x: attacker.x + 60,
				y: attacker.y - 5,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 100,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 150,
			}, 'linear', 'fade');
			scene.showEffect('wisp', {
				x: attacker.x - 30,
				y: attacker.y + 60,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 100,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 250,
			}, 'linear', 'fade');
			scene.showEffect('wisp', {
				x: attacker.x + 20,
				y: attacker.y - 50,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 100,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 250,
			}, 'linear', 'fade');
			scene.showEffect('wisp', {
				x: attacker.x - 70,
				y: attacker.y - 50,
				z: attacker.z,
				scale: 0.7,
				opacity: 0.7,
				time: 100,
			}, {
				x: attacker.x,
				y: attacker.y,
				scale: 0.2,
				opacity: 0.2,
				time: 300,
			}, 'linear', 'fade');

			scene.showEffect('wisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 1.5,
				opacity: 1,
			}, {
				scale: 4,
				time: 600,
			}, 'linear', 'explode');
			scene.showEffect('electroball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 2,
				opacity: 0,
			}, {
				scale: 2.25,
				opacity: 0.1,
				time: 600,
			}, 'linear', 'explode');
			scene.showEffect('energyball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 2,
				opacity: 0,
				time: 200,
			}, {
				scale: 2.25,
				opacity: 0.1,
				time: 600,
			}, 'linear', 'explode');

			scene.showEffect('electroball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 6,
				opacity: 0.2,
			}, {
				scale: 1,
				opacity: 0,
				time: 300,
			}, 'linear');
			scene.showEffect('electroball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 6,
				opacity: 0.2,
				time: 150,
			}, {
				scale: 1,
				opacity: 0,
				time: 450,
			}, 'linear');
			scene.showEffect('electroball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 6,
				opacity: 0.2,
				time: 300,
			}, {
				scale: 1,
				opacity: 0,
				time: 600,
			}, 'linear');
			scene.showEffect('ultra', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 1,
				time: 600,
			}, {
				scale: 1,
				opacity: 0,
				time: 900,
			}, 'decel');
			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y - 60,
				z: attacker.z,
				scale: 0.5,
				xscale: 0.25,
				yscale: 0,
				opacity: 0.5,
				time: 600,
			}, {
				scale: 2,
				xscale: 6,
				yscale: 1,
				opacity: 0,
				time: 800,
			}, 'linear');
			scene.showEffect('iceball', {
				x: attacker.x,
				y: attacker.y - 60,
				z: attacker.z,
				scale: 0.5,
				xscale: 0.25,
				yscale: 0.75,
				opacity: 0.5,
				time: 800,
			}, {
				scale: 2,
				xscale: 6,
				opacity: 0.1,
				time: 1000,
			}, 'linear');
		},
	},
};
export const BattleStatusAnims: AnimTable = {
	brn: {
		anim(scene, [attacker]) {
			scene.showEffect('fireball', {
				x: attacker.x - 20,
				y: attacker.y - 15,
				z: attacker.z,
				scale: 0.2,
				opacity: 0.3,
			}, {
				x: attacker.x + 40,
				y: attacker.y + 15,
				z: attacker.z,
				scale: 1,
				opacity: 1,
				time: 300,
			}, 'swing', 'fade');
		},
	},
	psn: {
		anim(scene, [attacker]) {
			scene.showEffect('poisonwisp', {
				x: attacker.x + 30,
				y: attacker.y - 40,
				z: attacker.z,
				scale: 0.2,
				opacity: 1,
				time: 0,
			}, {
				y: attacker.y,
				scale: 1,
				opacity: 0.5,
				time: 300,
			}, 'decel', 'fade');
			scene.showEffect('poisonwisp', {
				x: attacker.x - 30,
				y: attacker.y - 40,
				z: attacker.z,
				scale: 0.2,
				opacity: 1,
				time: 100,
			}, {
				y: attacker.y,
				scale: 1,
				opacity: 0.5,
				time: 400,
			}, 'decel', 'fade');
			scene.showEffect('poisonwisp', {
				x: attacker.x,
				y: attacker.y - 40,
				z: attacker.z,
				scale: 0.2,
				opacity: 1,
				time: 200,
			}, {
				y: attacker.y,
				scale: 1,
				opacity: 0.5,
				time: 500,
			}, 'decel', 'fade');
		},
	},
	slp: {
		anim(scene, [attacker]) {
			scene.showEffect('wisp', {
				x: attacker.x,
				y: attacker.y + 20,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.1,
			}, {
				x: attacker.x,
				y: attacker.y + 20,
				z: attacker.behind(-50),
				scale: 1.5,
				opacity: 1,
				time: 400,
			}, 'ballistic2Under', 'fade');
			scene.showEffect('wisp', {
				x: attacker.x,
				y: attacker.y + 20,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.1,
				time: 200,
			}, {
				x: attacker.x,
				y: attacker.y + 20,
				z: attacker.behind(-50),
				scale: 1.5,
				opacity: 1,
				time: 600,
			}, 'ballistic2Under', 'fade');
		},
	},
	par: {
		anim(scene, [attacker]) {
			scene.showEffect('electroball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 1.5,
				opacity: 0.2,
			}, {
				scale: 2,
				opacity: 0.1,
				time: 300,
			}, 'linear', 'fade');

			attacker.delay(100);
			attacker.anim({
				x: attacker.x - 1,
				time: 75,
			}, 'swing');
			attacker.anim({
				x: attacker.x + 1,
				time: 75,
			}, 'swing');
			attacker.anim({
				x: attacker.x - 1,
				time: 75,
			}, 'swing');
			attacker.anim({
				x: attacker.x + 1,
				time: 75,
			}, 'swing');
			attacker.anim({
				x: attacker.x - 1,
				time: 75,
			}, 'swing');
			attacker.anim({
				time: 100,
			}, 'accel');
		},
	},
	frz: {
		anim(scene, [attacker]) {
			scene.showEffect('icicle', {
				x: attacker.x - 30,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 200,
			}, {
				scale: 0.9,
				opacity: 0,
				time: 600,
			}, 'linear', 'fade');
			scene.showEffect('icicle', {
				x: attacker.x,
				y: attacker.y - 30,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 300,
			}, {
				scale: 0.9,
				opacity: 0,
				time: 650,
			}, 'linear', 'fade');
			scene.showEffect('icicle', {
				x: attacker.x + 15,
				y: attacker.y,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 400,
			}, {
				scale: 0.9,
				opacity: 0,
				time: 700,
			}, 'linear', 'fade');
			scene.showEffect('wisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 1,
				opacity: 0.5,
			}, {
				scale: 3,
				opacity: 0,
				time: 600,
			}, 'linear', 'fade');
		},
	},
	flinch: {
		anim(scene, [attacker]) {
			scene.showEffect('shadowball', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 1,
				opacity: 0.2,
			}, {
				scale: 3,
				opacity: 0.1,
				time: 300,
			}, 'linear', 'fade');
		},
	},
	attracted: {
		anim(scene, [attacker]) {
			scene.showEffect('heart', {
				x: attacker.x + 20,
				y: attacker.y + 20,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 0,
			}, {
				scale: 1,
				opacity: 1,
				time: 300,
			}, 'ballistic2Under', 'fade');
			scene.showEffect('heart', {
				x: attacker.x - 20,
				y: attacker.y + 10,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 100,
			}, {
				scale: 1,
				opacity: 1,
				time: 400,
			}, 'ballistic2Under', 'fade');
			scene.showEffect('heart', {
				x: attacker.x,
				y: attacker.y + 40,
				z: attacker.z,
				scale: 0.5,
				opacity: 0.5,
				time: 200,
			}, {
				scale: 1,
				opacity: 1,
				time: 500,
			}, 'ballistic2Under', 'fade');
		},
	},
	cursed: {
		anim(scene, [attacker]) {
			scene.backgroundEffect('#000000', 700, 0.2);
			attacker.delay(300);
			attacker.anim({x: attacker.x - 5, time: 50});
			attacker.anim({x: attacker.x + 5, time: 50});
			attacker.anim({x: attacker.x - 5, time: 50});
			attacker.anim({x: attacker.x + 5, time: 50});
			attacker.anim({x: attacker.x, time: 50});

			scene.showEffect(attacker.sp, {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				opacity: 0.5,
				time: 0,
			}, {
				z: attacker.behind(20),
				opacity: 0,
				time: 600,
			}, 'decel');
		},
	},
	confused: {
		anim(scene, [attacker]) {
			scene.showEffect('electroball', {
				x: attacker.x + 50,
				y: attacker.y + 30,
				z: attacker.z,
				scale: 0.1,
				opacity: 1,
				time: 400,
			}, {
				x: attacker.x - 50,
				scale: 0.15,
				opacity: 0.4,
				time: 600,
			}, 'linear', 'fade');
			scene.showEffect('electroball', {
				x: attacker.x - 50,
				y: attacker.y + 30,
				z: attacker.z,
				scale: 0.1,
				opacity: 1,
				time: 400,
			}, {
				x: attacker.x + 50,
				scale: 0.15,
				opacity: 0.4,
				time: 600,
			}, 'linear', 'fade');
			scene.showEffect('electroball', {
				x: attacker.x + 50,
				y: attacker.y + 30,
				z: attacker.z,
				scale: 0.1,
				opacity: 1,
				time: 600,
			}, {
				x: attacker.x - 50,
				scale: 0.4,
				opacity: 0.4,
				time: 800,
			}, 'linear', 'fade');
			scene.showEffect('electroball', {
				x: attacker.x - 50,
				y: attacker.y + 30,
				z: attacker.z,
				scale: 0.15,
				opacity: 1,
				time: 600,
			}, {
				x: attacker.x + 50,
				scale: 0.4,
				opacity: 0.4,
				time: 800,
			}, 'linear', 'fade');
		},
	},
	confusedselfhit: {
		anim(scene, [attacker]) {
			scene.showEffect('wisp', {
				x: attacker.x,
				y: attacker.y,
				z: attacker.z,
				scale: 0,
				opacity: 0.5,
			}, {
				scale: 2,
				opacity: 0,
				time: 200,
			}, 'linear');
			attacker.delay(50);
			attacker.anim({
				x: attacker.leftof(2),
				z: attacker.behind(5),
				time: 100,
			}, 'swing');
			attacker.anim({
				time: 300,
			}, 'swing');
		},
	},
};
BattleStatusAnims['focuspunch'] = {anim: BattleStatusAnims['flinch'].anim};

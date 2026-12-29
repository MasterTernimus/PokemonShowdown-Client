/**
 * Search
 *
 * Basically just an improved version of utilichart
 *
 * Dependencies: jQuery, battledata, search-index
 * Optional dependencies: pokedex, moves, items, abilities
 *
 * @author Guangcong Luo <guangcongluo@gmail.com>
 */

(function (exports, $) {
	'use strict';

	function Search(elem, viewport) {
		this.$el = $(elem);
		this.el = this.$el[0];
		this.$viewport = (viewport ? $(viewport) : $(window));

		this.urlRoot = '';
		this.q = undefined; // uninitialized
		this.exactMatch = false;

		this.resultSet = null;
		this.filters = null;
		this.sortCol = null;
		this.renderedIndex = 0;
		this.renderingDone = true;
		this.externalFilter = false;
		this.cur = {};
		this.$inputEl = null;
		this.gen = 9;
		this.mod = null;

		this.engine = new DexSearch();
		window.search = this;

		var self = this;

		var openPassiveButton = null, openPassivePanel = null, retargetedPassiveRow = null;
		function closePassiveHelp() {
			if (!openPassiveButton) return;
			openPassiveButton.setAttribute('aria-expanded', 'false');
			openPassivePanel.hidden = true;
			openPassiveButton = openPassivePanel = null;
		}
		this.$el.on('pointerdown', '.pokemon-passive-badge', function (e) {
			retargetedPassiveRow = null;
			if (e.originalEvent && e.originalEvent.pointerType === 'touch') {
				// Chromium may retarget a name tap to the nearby help button.
				var hit = document.elementFromPoint(e.clientX, e.clientY);
				if (!$(hit).closest('.pokemon-passive-badge').length) retargetedPassiveRow = $(hit).closest('a.pokemon-picker-row')[0] || null;
			}
			e.stopPropagation();
		});
		this.$el.on('click', '.pokemon-passive-badge', function (e) {
			e.preventDefault(); e.stopImmediatePropagation();
			var selectedRow = retargetedPassiveRow;
			retargetedPassiveRow = null;
			if (selectedRow && e.originalEvent && e.originalEvent.detail > 0) {
				selectedRow.click();
				return;
			}
			var closing = openPassiveButton === this;
			closePassiveHelp();
			if (closing) return;
			var panel = this.nextElementSibling;
			// Build short passive descriptions only when requested, never for every search row.
			if (!panel.textContent) {
				var species = (self.engine ? self.engine.dex : Dex).species.get(this.dataset.passiveSpecies);
				panel.innerHTML = (species.passives || []).map(function (id) {
					var passive = Dex.getPassiveAbilityDetails(id);
					return '<strong>' + BattleLog.escapeHTML(passive.name) + '</strong><span>' +
                        BattleLog.escapeHTML(passive.shortDesc || 'No additional effect.') + '</span>';
				}).join('');
			}
			panel.hidden = false;
			this.setAttribute('aria-expanded', 'true');
			var box = this.getBoundingClientRect(), panelBox = panel.getBoundingClientRect();
			panel.style.left = Math.max(8, Math.min(box.left, window.innerWidth - panelBox.width - 8)) + 'px';
			panel.style.top = Math.max(8, Math.min(box.bottom + 5, window.innerHeight - panelBox.height - 8)) + 'px';
			openPassiveButton = this; openPassivePanel = panel;
		});
		this.$el.on('keydown', '.pokemon-passive-badge', function (e) {
			if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); closePassiveHelp(); }
		});
		this.$el.on('focusout', '.pokemon-passive-badge', closePassiveHelp);
		this.$el.on('click', '[data-entry^="pokemon|"]', closePassiveHelp);
		function dismissPassiveHelp(e) {
			if (!$(e.target).closest('.pokemon-passive-badge').length) closePassiveHelp();
		}
		this.$viewport.on('pointerdown.passivehelp', dismissPassiveHelp);
		// Constant work on scroll; the panel never intercepts wheel/touch gestures.
		this.el.addEventListener('wheel', closePassiveHelp, {passive: true});
		this.el.addEventListener('touchmove', closePassiveHelp, {passive: true});
		this.$viewport[0].addEventListener('scroll', closePassiveHelp, {passive: true});
		this.destroy = function () {
			this.cancelRendering();
			closePassiveHelp();
			this.$viewport.off('pointerdown.passivehelp', dismissPassiveHelp);
			this.$viewport[0].removeEventListener('scroll', closePassiveHelp);
			this.el.removeEventListener('wheel', closePassiveHelp);
			this.el.removeEventListener('touchmove', closePassiveHelp);
			if (window.search === this) window.search = null;
		};

		this.$el.on('click', '.more button', function (e) {
			e.preventDefault();
			self.updateScroll(true);
		});
		this.$el.on('click', '.filter', function (e) {
			e.preventDefault();
			self.removeFilter(e);
			if (self.$inputEl && self.$inputEl[0]) self.$inputEl[0].focus({preventScroll: true});
		});
		this.$el.on('pointerdown', '.sortcol, .filter, .more button', function (e) {
			// Keep the editor from committing and replacing the header before the click.
			e.preventDefault();
		});
		this.$el.on('click', '.sortcol', function (e) {
			e.preventDefault();
			e.stopPropagation();
			var sortCol = e.currentTarget.dataset.sort;
			var keepFocus = e.currentTarget === document.activeElement;
			self.engine.toggleSort(sortCol);
			self.sortCol = self.engine.sortCol;
			self.find(self.engine.query);
			if (keepFocus) {
				self.$el.find('.sortcol').filter(function () {
					return this.dataset.sort === sortCol;
				}).first().trigger('focus');
			}
		});
	}

	Search.prototype.$ = function (query) {
		return this.$el.find(query);
	};

	//
	// Search functions
	//

	Search.prototype.find = function (query, firstElem) {
		if (!this.engine.find(query)) return; // nothing changed
		this.cancelRendering();

		this.exactMatch = this.engine.exactMatch;
		this.q = this.engine.query;
		this.resultSet = this.engine.results;
		if (firstElem && !(this.engine.familyRoles && this.engine.familyRoles.length) && (this.engine.typedSearch.searchType !== 'pokemon' || this.engine.pickerMatches(firstElem))) {
			if (this.engine.typedSearch.searchType === 'item') {
				this.resultSet = this.resultSet.filter(function (row) { return row[0] !== 'item' || row[1] !== firstElem; });
			}
			var pinned = [[this.engine.typedSearch.searchType, firstElem]];
			this.resultSet = this.engine.typedSearch.searchType === 'move' ?
				this.engine.getDisplayResults(pinned) : pinned.concat(this.resultSet);
			if (this.resultSet.length > 1 && ['sortpokemon', 'sortmove'].includes(this.resultSet[1][0])) {
				var sortRow = this.resultSet[1];
				this.resultSet[1] = this.resultSet[0];
				this.resultSet[0] = sortRow;
			}
		}
		if (this.rosterFilter && this.engine.typedSearch && this.engine.typedSearch.searchType === 'pokemon') {
			// A species lookup can also match filter descriptions. Keep the picker on species results.
			if (this.engine.query && Dex.species.get(this.engine.query).exists) {
				this.resultSet = this.resultSet.filter(function (row) {
					return row[0] === 'pokemon' || row[0] === 'sortpokemon';
				});
			}
			this.resultSet = this.rosterFilter(this.resultSet);
			if (this.engine.groupFamilyRows) this.resultSet = this.engine.groupFamilyRows(this.resultSet);
		}
		if (!(this.engine.familyRoles && this.engine.familyRoles.length) && this.engine.typedSearch && this.engine.typedSearch.searchType === 'pokemon' && this.$el && this.$el.closest && this.$el.closest('.teambuilder-results').length && !this.resultSet.some(function (row) {return row[0] === 'sortpokemon';})) {
			this.resultSet = [['sortpokemon', '']].concat(this.resultSet);
		}
		if (this.filters) {
			this.resultSet = [['html', this.getFilterText()]].concat(this.resultSet);
		}

		this.renderedIndex = 0;
		this.renderingDone = false;
		this.updateScroll();
		return true;
	};
	Search.prototype.addFilter = function (node) {
		if (!node.dataset.entry) return false;
		var entry = node.dataset.entry.split('|');
		var result = this.engine.addFilter(entry);
		this.filters = this.engine.filters;
		return result;
	};
	Search.prototype.removeFilter = function (e) {
		var result;
		if (e) {
			result = this.engine.removeFilter(e.currentTarget.value.split(':'));
		} else {
			result = this.engine.removeFilter();
		}
		this.filters = this.engine.filters;
		this.find('');
		return result;
	};
	Search.prototype.getFilterText = function (q) {
		var buf = '<p>Filters: ';
		for (var i = 0; i < this.filters.length; i++) {
			var text = this.filters[i][1];
			if (this.filters[i][0] === 'move') text = Dex.moves.get(text).name;
			if (this.filters[i][0] === 'pokemon') text = Dex.species.get(text).name;
			buf += '<button class="filter" value="' + BattleLog.escapeHTML(this.filters[i].join(':')) + '">' + text + ' <i class="fa fa-times-circle"></i></button> ';
		}
		if (!q) buf += '<small style="color: #888">(backspace = delete filter)</small>';
		return buf + '</p>';
	};
	Search.prototype.pauseRendering = function () {
		this.renderEpoch = (this.renderEpoch || 0) + 1;
		this.renderBatchResults = null;
	};
	Search.prototype.cancelRendering = function () {
		this.renderEpoch = (this.renderEpoch || 0) + 1;
		this.renderBatchResults = null;
		this.renderingDone = true;
		this.renderList = null;
	};
	Search.prototype.updateScroll = function (forceAdd) {
		if (this.renderingDone) return;
		// Hidden rooms stay attached; zero geometry must not drain their whole catalog.
		if (this.renderAll && this.el.getClientRects && !this.el.getClientRects().length) return;
		// Stats and Details reuse this container; never append into their markup.
		if (this.renderedIndex && this.el.firstChild !== this.renderList) {
			this.cancelRendering();
			return;
		}
		// Continuous teambuilder results grow only when their end approaches the
		// room viewport, rather than draining the entire catalog every frame.
		if (this.renderAll && this.renderedIndex && !forceAdd && this.el.getBoundingClientRect) {
			var bounds = this.el.getBoundingClientRect();
			var viewport = this.$viewport[0];
			var viewportBottom = viewport && viewport.getBoundingClientRect ? viewport.getBoundingClientRect().bottom : window.innerHeight;
			if (bounds.bottom > Math.min(viewportBottom, window.innerHeight) + 300) return;
		}
		var top = this.$viewport.scrollTop();
		var bottom = top + this.$viewport.height();
		var windowHeight = $(window).height();
		var i = this.renderedIndex;
		var finalIndex = Math.floor(bottom / 33) + 1;
		if (!this.renderAll && !forceAdd && finalIndex <= i) return;
		if (finalIndex < i + 20) finalIndex = i + 20;
		if (bottom - top > windowHeight && !i) finalIndex = 20;
		if (forceAdd && finalIndex > i + 40) finalIndex = i + 40;

		var resultSet = this.resultSet;
		// Yield between batches so changing fields/profiles does not build thousands of rows in one task.
		if (this.renderAll) finalIndex = Math.min(i + 30, resultSet.length + 1);
		var buf = '';
		while (i < finalIndex) {
			if (!resultSet[i]) {
				this.renderingDone = true;
				break;
			}
			var row = resultSet[i];

			var errorMessage = '';
			var label;
			if ((label = this.engine.filterLabel(row[0]))) {
				errorMessage = '<span class="col filtercol"><em>' + label + '</em></span>';
			} else if ((label = this.engine.illegalLabel(row[1]))) {
				errorMessage = '<span class="col illegalcol"><em>' + label + '</em></span>';
			}

			var mStart = 0;
			var mEnd = 0;
			if (row.length > 3) {
				mStart = row[2];
				mEnd = row[3];
			}
			buf += this.renderRow(row[1], row[0], mStart, mEnd, errorMessage, row[1] in this.cur ? ' class="cur"' : '');

			i++;
		}
		if (!this.renderedIndex) {
			this.el.innerHTML = '<ul class="utilichart"' + (this.renderAll ? '' : ' style="height:' + (resultSet.length * 33) + 'px"') + '>' + buf + (!this.renderAll && !this.renderingDone ? '<li class="result more"><p><button class="button big">More</button></p></li>' : '') + '</ul>';
			this.moreVisible = !this.renderAll && !this.renderingDone;
			this.renderList = this.el.firstChild;
		} else {
			if (this.moreVisible) {
				this.$el.find('.more').remove();
				if (!forceAdd) this.moreVisible = false;
			}
			$(this.el.firstChild).append(buf + (!this.renderAll && forceAdd && !this.renderingDone ? '<li class="result more"><p><button class="button big">More</button></p></li>' : ''));
		}
		this.renderedIndex = i;
		if (this.renderAll && !this.renderingDone && this.renderBatchResults !== resultSet) {
			var self = this;
			var renderEpoch = this.renderEpoch;
			this.renderBatchResults = resultSet;
			window.requestAnimationFrame(function () {
				if (self.renderEpoch !== renderEpoch || self.renderBatchResults !== resultSet || self.el.isConnected === false) return;
				self.renderBatchResults = null;
				if (self.resultSet === resultSet) self.updateScroll();
			});
		}
	};
	Search.prototype.setType = function (qType, format, set, cur) {
		this.moveDisplaySet = qType === 'move' ? set : null;
		this.engine.setType(qType, format, set);
		this.filters = this.engine.filters;
		this.sortCol = this.engine.sortCol;
		this.cur = cur || {};
		var firstElem;
		for (var id in cur) {
			firstElem = id;
			break;
		}
		this.find('', firstElem);
	};

	/*********************************************************
	 * Rendering functions
	 *********************************************************/

	// These all have static versions

	Search.prototype.renderRow = function (id, type, matchStart, matchLength, errorMessage, attrs) {
		// errorMessage = '<span class="col illegalcol"><em>' + errorMessage + '</em></span>';
		switch (type) {
		case 'html':
			return '<li class="result">' + id + '</li>';
		case 'header':
			if (this.engine && this.engine.familyRoles && this.engine.familyRoles.length) {
				return '<li class="result family-heading"><h3>' + BattleLog.escapeHTML(id) + '</h3></li>';
			}
			return '<li class="result"><h3>' + id + '</h3></li>';
		case 'sortpokemon':
			return this.renderPokemonSortRow();
		case 'sortmove':
			return this.renderMoveSortRow();
		case 'pokemon':
			var pokemon = this.engine.dex.species.get(id);
			var choices = this.engine.familyChoices && this.engine.familyChoices.get(id);
			if (choices) {
				var escape = BattleLog.escapeHTML;
				var info = choices.map(function (choice) {
					var label = choice.ability;
					if (choices.length > 1 && choice.role !== label) label += ' (' + choice.role + ')';
					return '<span class="family-source"><small>' + escape(choice.slot) + '</small>' + escape(label) + '</span>';
				}).join('');
				var icons = pokemon.types.map(function (t) {return Dex.getTypeIcon(t);}).join('');
				return '<li class="result family-member"><a' + attrs + ' data-entry="pokemon|' + escape(pokemon.name) + '">' +
					'<span class="family-icon" style="' + Dex.getPokemonIcon(id) + '"></span>' +
					'<span class="family-name">' + escape(pokemon.name) + '</span><span class="family-types">' + icons + '</span>' +
					'<span class="family-choice">' + info + '</span>' + (errorMessage || '') + '</a></li>';
			}
			var battleParent = pokemon.battleOnly || (pokemon.requiredItem && pokemon.changesFrom);
			if (this.engine.query === '-custom' && battleParent) {
				var parents = Array.isArray(battleParent) ? battleParent.join(' / ') : battleParent;
				var guidance = 'Battle-only form. Start with ' + parents + '.';
				var required = pokemon.requiredItem || (pokemon.requiredItems || []).join(' / ');
				if (required) guidance += ' Required item: ' + required + '.';
				// A div keeps inspection rows out of click and keyboard set selection.
				var preview = this.renderPokemonRow(pokemon, matchStart, matchLength, '', '')
					.replace(/<a[^>]*>/, '<div class="custom-form-preview" style="padding:1px 0">').replace('</a>', '</div>');
				return preview.replace('</li>', '<p style="margin:2px 8px 8px">' + BattleLog.escapeHTML(guidance) + '</p></li>');
			}
			return this.renderPokemonRow(pokemon, matchStart, matchLength, errorMessage, attrs);
		case 'move':
			var move = this.engine.dex.moves.get(id);
			return this.renderMoveRow(move, matchStart, matchLength, errorMessage, attrs);
		case 'item':
			var item = this.engine.dex.items.get(id);
			return this.renderItemRow(item, matchStart, matchLength, errorMessage, attrs);
		case 'ability':
			var ability = this.engine.dex.abilities.get(id);
			return this.renderAbilityRow(ability, matchStart, matchLength, errorMessage, attrs);
		case 'type':
			var type = {name: id[0].toUpperCase() + id.substr(1)};
			return this.renderTypeRow(type, matchStart, matchLength, errorMessage);
		case 'egggroup':
			// very hardcode
			var egName;
			if (id === 'humanlike') egName = 'Human-Like';
			else if (id === 'water1') egName = 'Water 1';
			else if (id === 'water2') egName = 'Water 2';
			else if (id === 'water3') egName = 'Water 3';
			if (egName) {
				if (matchLength > 5) matchLength++;
			} else {
				egName = id[0].toUpperCase() + id.substr(1);
			}
			var egggroup = {name: egName};
			return this.renderEggGroupRow(egggroup, matchStart, matchLength, errorMessage);
		case 'tier':
			// very hardcode
			var tierTable = {
				uber: "Uber",
				ou: "OU",
				uu: "UU",
				ru: "RU",
				nu: "NU",
				pu: "PU",
				zu: "ZU",
				nfe: "NFE",
				lc: "LC",
				cap: "CAP",
				caplc: "CAP LC",
				capnfe: "CAP NFE",
				uubl: "UUBL",
				rubl: "RUBL",
				nubl: "NUBL",
				publ: "PUBL",
				zubl: "ZUBL"
			};
			var tier = {name: tierTable[id]};
			return this.renderTierRow(tier, matchStart, matchLength, errorMessage);
		case 'category':
			var category = {name: id[0].toUpperCase() + id.substr(1), id: id};
			return this.renderCategoryRow(category, matchStart, matchLength, errorMessage);
		case 'article':
			var articleTitle = (window.BattleArticleTitles && BattleArticleTitles[id]) || (id[0].toUpperCase() + id.substr(1));
			var article = {name: articleTitle, id: id};
			return this.renderArticleRow(article, matchStart, matchLength, errorMessage);
		}
		return 'Error: not found';
	};
	Search.prototype.renderPokemonSortRow = function () {
		var organized = this.$el && this.$el.closest('.teambuilder-results').length;
		var buf = '<li class="result"><div class="sortrow' + (organized ? ' pokemon-picker-sort' : '') + '">';
		buf += '<button class="sortcol numsortcol' + (!this.sortCol ? ' cur' : '') + '">' + (!this.sortCol ? 'Sort: ' : this.engine.firstPokemonColumn) + '</button>';
		buf += '<button class="sortcol pnamesortcol' + (this.sortCol === 'name' ? ' cur' : '') + '" data-sort="name">Name</button>';
		buf += '<button class="sortcol typesortcol' + (this.sortCol === 'type' ? ' cur' : '') + '" data-sort="type">Types</button>';
		buf += '<button class="sortcol abilitysortcol' + (this.sortCol === 'ability' ? ' cur' : '') + '" data-sort="ability">Abilities</button>';
		buf += '<button class="sortcol statsortcol' + (this.sortCol === 'hp' ? ' cur' : '') + '" data-sort="hp">HP</button>';
		buf += '<button class="sortcol statsortcol' + (this.sortCol === 'atk' ? ' cur' : '') + '" data-sort="atk">Atk</button>';
		buf += '<button class="sortcol statsortcol' + (this.sortCol === 'def' ? ' cur' : '') + '" data-sort="def">Def</button>';
		if (this.engine.dex.gen >= 2) {
			buf += '<button class="sortcol statsortcol' + (this.sortCol === 'spa' ? ' cur' : '') + '" data-sort="spa">SpA</button>';
			buf += '<button class="sortcol statsortcol' + (this.sortCol === 'spd' ? ' cur' : '') + '" data-sort="spd">SpD</button>';
		} else {
			buf += '<button class="sortcol statsortcol' + (this.sortCol === 'spa' ? ' cur' : '') + '" data-sort="spa">Spc</button>';
		}
		buf += '<button class="sortcol statsortcol' + (this.sortCol === 'spe' ? ' cur' : '') + '" data-sort="spe">Spe</button>';
		buf += '<button class="sortcol statsortcol' + (this.sortCol === 'bst' ? ' cur' : '') + '" data-sort="bst">BST</button>';
		buf += '</div></li>';
		return buf;
	};
	Search.prototype.renderMoveSortRow = function () {
		var buf = '<li class="result move-sort-result"><div class="sortrow move-sort-row">';
		var columns = [['name', 'Name', 'movename'], ['type', 'Type', 'movetype'], ['category', 'Cat', 'movetype'],
			['power', 'Pow', 'power'], ['accuracy', 'Acc', 'accuracy'], ['pp', 'PP', 'pp']];
		for (var i = 0; i < columns.length; i++) {
			var id = columns[i][0], active = this.sortCol === id;
			var filter = id === 'type' || id === 'category';
			var title = filter ? 'Filter by ' + id : 'Sort by ' + ({name: 'name', power: 'power', accuracy: 'accuracy', pp: 'maximum PP'})[id];
			var ascending = (id === 'name') !== !!(this.engine && this.engine.reverseSort);
			if (active && !filter) title += ascending ? ' (ascending)' : ' (descending)';
			buf += '<button type="button" class="sortcol ' + columns[i][2] + 'sortcol' + (active ? ' cur' : '') +
				'" data-sort="' + id + '" aria-pressed="' + active + '" aria-label="' + title + '" title="' + title + '">' +
				columns[i][1] + (active && !filter ? '<span class="sort-direction" aria-hidden="true">' + (ascending ? '↑' : '↓') + '</span>' : '') + '</button>';
		}
		buf += '<span class="move-effect-heading">Effect</span>';
		buf += '</div></li>';
		return buf;
	};
	Search.prototype.renderPokemonRow = function (pokemon, matchStart, matchLength, errorMessage, attrs) {
		if (!attrs) attrs = '';
		if (!pokemon) return '<li class="result">Unrecognized pokemon</li>';
		var id = toID(pokemon.name);
		var organized = this.$el && this.$el.closest('.teambuilder-results').length;
		if (Search.urlRoot) attrs += ' href="' + Search.urlRoot + 'pokemon/' + id + '" data-target="push"';
		var dex = this.engine ? this.engine.dex : Dex;
		var passives = dex.species.get(id).passives || [];
		var buf = '<li class="result' + (passives.length ? ' pokemonpassiveresult' : '') + '"><a' + (organized ? ' class="pokemon-picker-row"' : '') + attrs + ' data-entry="pokemon|' + BattleLog.escapeHTML(pokemon.name) + '">';

		// number
		var tier = this.engine ? this.engine.getTier(pokemon) : pokemon.num;
		// buf += '<span class="col numcol">' + (pokemon.num >= 0 ? pokemon.num : 'CAP') + '</span> ';
		buf += '<span class="col numcol">' + tier + '</span> ';

		// icon
		buf += '<span class="col iconcol">';
		buf += '<span style="' + Dex.getPokemonIcon(pokemon.name) + '"></span>';
		buf += '</span> ';

		// name
		var name = pokemon.name;
		var tagStart = (pokemon.forme ? name.length - pokemon.forme.length - 1 : 0);
		if (tagStart) name = name.substr(0, tagStart);
		if (matchLength) {
			name = name.substr(0, matchStart) + '<b>' + name.substr(matchStart, matchLength) + '</b>' + name.substr(matchStart + matchLength);
		}
		if (tagStart) {
			if (matchLength && matchStart + matchLength > tagStart) {
				if (matchStart < tagStart) {
					matchLength -= tagStart - matchStart;
					matchStart = tagStart;
				}
				name += '<small>' + pokemon.name.substr(tagStart, matchStart - tagStart) + '<b>' + pokemon.name.substr(matchStart, matchLength) + '</b>' + pokemon.name.substr(matchStart + matchLength) + '</small>';
			} else {
				name += '<small>' + pokemon.name.substr(tagStart) + '</small>';
			}
		}
		buf += '<span class="col pokemonnamecol">' + name;

		if (passives.length) {
			var passiveNames = passives.map(function (passive) { return BattleLog.escapeHTML(dex.abilities.get(passive).name); });
			buf += '<span class="pokemon-passive-help"><button type="button" class="pokemon-passive-badge" data-passive-species="' + id + '" aria-expanded="false" aria-label="Passive details for ' + BattleLog.escapeHTML(pokemon.name) + '">Passive &middot; ' + passiveNames.join(', ') + '</button>';
			buf += '<span class="pokemon-passive-tooltip" role="tooltip" hidden></span></span>';
		}

		buf += '</span> ';

		// error
		if (errorMessage) {
			buf += errorMessage + '</a></li>';
			return buf;
		}

		var gen = this.engine ? this.engine.dex.gen : 9;

		// type
		buf += '<span class="col typecol">';
		var types = pokemon.types;
		for (var i = 0; i < types.length; i++) {
			buf += Dex.getTypeIcon(types[i]);
		}
		buf += '</span> ';

		// abilities
		if (gen >= 3) {
			var abilityLabel = function (value, slot) {
				var label = BattleLog.escapeHTML(value || '');
				return '<span class="ability-name" title="' + label + '">' + label + (slot ? '<small class="ability-slot-label" title="Special ability slot">' + slot + '</small>' : '') + '</span>';
			};
			var abilities = Dex.forGen(gen).species.get(id).abilities;
			if (gen >= 5) {
				if (abilities['1']) {
					buf += '<span class="col twoabilitycol">' + abilityLabel(abilities['0']) + '' +
						abilityLabel(abilities['1']) + '</span>';
				} else {
					buf += '<span class="col abilitycol">' + abilityLabel(abilities['0']) + '</span>';
				}
				var unreleasedHidden = pokemon.unreleasedHidden;
				if (unreleasedHidden === 'Past' && (this.mod === 'natdex' || gen < 8)) unreleasedHidden = false;
				if (abilities['S']) {
					if (abilities['H']) {
						buf += '<span class="col twoabilitycol' + (unreleasedHidden ? ' unreleasedhacol' : '') + '">' + abilityLabel(abilities['H']) + abilityLabel(abilities['S'], 'S') + '</span>';
					} else {
						buf += '<span class="col abilitycol">' + abilityLabel(abilities['S'], 'S') + '</span>';
					}
				} else if (abilities['H']) {
					buf += '<span class="col abilitycol' + (unreleasedHidden ? ' unreleasedhacol' : '') + '">' + abilityLabel(abilities['H']) + '</span>';
				} else {
					buf += '<span class="col abilitycol"></span>';
				}
			} else {
				buf += '<span class="col abilitycol">' + abilityLabel(abilities['0']) + '</span>';
				buf += '<span class="col abilitycol">' + (abilities['1'] ? abilities['1'] : '') + '</span>';
			}
		} else {
			buf += '<span class="col abilitycol"></span>';
			buf += '<span class="col abilitycol"></span>';
		}

		// base stats
		var stats = pokemon.baseStats;
		buf += '<span class="col statcol"><em>HP</em><br />' + stats.hp + '</span> ';
		buf += '<span class="col statcol"><em>Atk</em><br />' + stats.atk + '</span> ';
		buf += '<span class="col statcol"><em>Def</em><br />' + stats.def + '</span> ';
		if (gen >= 2) {
			buf += '<span class="col statcol"><em>SpA</em><br />' + stats.spa + '</span> ';
			buf += '<span class="col statcol"><em>SpD</em><br />' + stats.spd + '</span> ';
		} else {
			buf += '<span class="col statcol"><em>Spc</em><br />' + stats.spa + '</span> ';
		}
		buf += '<span class="col statcol"><em>Spe</em><br />' + stats.spe + '</span> ';
		var bst = 0;
		for (i in stats) {
			if (i === 'spd' && gen === 1) continue;
			bst += stats[i];
		}
		buf += '<span class="col bstcol"><em>BST</em><br />' + bst + '</span> ';

		buf += '</a></li>';

		return buf;
	};
	Search.prototype.renderTaggedPokemonRowInner = function (pokemon, tag, errorMessage) {
		var attrs = '';
		if (Search.urlRoot) attrs = ' href="' + Search.urlRoot + 'pokemon/' + toID(pokemon.name) + '" data-target="push"';
		var buf = '<a' + attrs + ' data-entry="pokemon|' + BattleLog.escapeHTML(pokemon.name) + '">';

		// tag
		buf += '<span class="col tagcol shorttagcol">' + tag + '</span> ';

		// icon
		buf += '<span class="col iconcol">';
		buf += '<span style="' + Dex.getPokemonIcon(pokemon.name) + '"></span>';
		buf += '</span> ';

		// name
		var name = pokemon.name;
		var tagStart = (pokemon.forme ? name.length - pokemon.forme.length - 1 : 0);
		if (tagStart) name = name.substr(0, tagStart) + '<small>' + pokemon.name.substr(tagStart) + '</small>';
		buf += '<span class="col shortpokemonnamecol">' + name + '</span> ';

		// error
		if (errorMessage) {
			buf += errorMessage + '</a></li>';
			return buf;
		}

		// type
		buf += '<span class="col typecol">';
		for (var i = 0; i < pokemon.types.length; i++) {
			buf += Dex.getTypeIcon(pokemon.types[i]);
		}
		buf += '</span> ';

		// abilities
		buf += '<span style="float:left;min-height:26px">';
		if (pokemon.abilities['1']) {
			buf += '<span class="col twoabilitycol">';
		} else {
			buf += '<span class="col abilitycol">';
		}
		for (var i in pokemon.abilities) {
			var ability = pokemon.abilities[i];
			if (!ability) continue;

			if (i === '1') buf += '<br />';
			if (i === 'H') ability = '</span><span class="col abilitycol"><em>' + pokemon.abilities[i] + '</em>';
			buf += ability;
		}
		if (!pokemon.abilities['H']) buf += '</span><span class="col abilitycol">';
		buf += '</span>';
		buf += '</span>';

		// base stats
		buf += '<span style="float:left;min-height:26px">';
		buf += '<span class="col statcol"><em>HP</em><br />' + pokemon.baseStats.hp + '</span> ';
		buf += '<span class="col statcol"><em>Atk</em><br />' + pokemon.baseStats.atk + '</span> ';
		buf += '<span class="col statcol"><em>Def</em><br />' + pokemon.baseStats.def + '</span> ';
		buf += '<span class="col statcol"><em>SpA</em><br />' + pokemon.baseStats.spa + '</span> ';
		buf += '<span class="col statcol"><em>SpD</em><br />' + pokemon.baseStats.spd + '</span> ';
		buf += '<span class="col statcol"><em>Spe</em><br />' + pokemon.baseStats.spe + '</span> ';
		var bst = 0;
		for (i in pokemon.baseStats) bst += pokemon.baseStats[i];
		buf += '<span class="col bstcol"><em>BST</em><br />' + bst + '</span> ';
		buf += '</span>';

		buf += '</a>';

		return buf;
	};

	function effectInfoButton(name, shortText, text, points) {
		return '<button type="button" class="ability-picker-info" aria-label="Full details for ' +
			BattleLog.escapeHTML(name) + '"' + (points ? ' data-guide="' + BattleLog.escapeHTML(points.join('\n')) + '"' : '') +
			' data-name="' + BattleLog.escapeHTML(name) +
			'" data-summary="' + BattleLog.escapeHTML(shortText) + '" data-description="' +
			BattleLog.escapeHTML(text) + '">ⓘ</button>';
	}

	Search.prototype.renderItemRow = function (item, matchStart, matchLength, errorMessage, attrs) {
		if (!attrs) attrs = '';
		if (!item) return '<li class="result">Unrecognized item</li>';
		var id = toID(item.name);
		if (Search.urlRoot) attrs += ' href="' + Search.urlRoot + 'items/' + id + '" data-target="push"';
		var favorite = '';
		if (this.renderAll && window.TeambuilderTools) {
			var starred = window.TeambuilderTools.itemData().favorites.includes(id);
			favorite = '<button type="button" class="item-favorite-toggle" name="starListedItem" value="' + id + '" aria-pressed="' + starred + '" aria-label="' + (starred ? 'Remove ' : 'Favorite ') + BattleLog.escapeHTML(item.name) + (starred ? ' from favorites' : '') + '" title="Toggle favorite">' + (starred ? '★' : '☆') + '</button>';
		}
		var buf = '<li class="result' + (favorite ? ' item-with-favorite' : '') + '">' + favorite + '<a' + attrs + ' data-entry="item|' + BattleLog.escapeHTML(item.name) + '">';

		// icon
		buf += '<span class="col itemiconcol">';
		buf += '<span style="' + Dex.getItemIcon(item) + '"></span>';
		buf += '</span> ';

		// name
		var name = item.name;
		if (matchLength) {
			name = name.substr(0, matchStart) + '<b>' + name.substr(matchStart, matchLength) + '</b>' + name.substr(matchStart + matchLength);
		}
		buf += '<span class="col namecol">' + name + '</span> ';

		// error
		if (errorMessage) {
			buf += errorMessage + '</a></li>';
			return buf;
		}

		// desc
		var summary = item.shortDesc || item.desc || '';
		var more = item.desc && item.desc !== summary && item.desc.length > summary.length &&
			!/^If held by an? .+, this item allows it to Mega Evolve/.test(item.desc);
		buf += '<span class="col itemdesccol" title="' + BattleLog.escapeHTML(more ? item.desc : summary) + '">' +
			BattleLog.escapeHTML(summary) + '</span></a>';
		if (more && this.renderAll) buf += effectInfoButton(item.name, summary, item.desc);
		buf += '</li>';

		return buf;
	};
	Search.prototype.renderAbilityRow = function (ability, matchStart, matchLength, errorMessage, attrs) {
		var species = this.engine && this.engine.typedSearch && this.engine.typedSearch.species;
		var passives = species ? this.engine.dex.species.get(species).passives : [];
		if (!attrs) attrs = '';
		if (!ability) return '<li class="result">Unrecognized ability</li>';
		var guide = Dex.getAbilityGuide(ability);
		ability = Dex.getAbilityDisplayDetails(ability, passives, species);
		var id = ability.id;
		if (Search.urlRoot) attrs += ' href="' + Search.urlRoot + 'abilities/' + id + '" data-target="push"';
		var buf = '<li class="result abilityresult"><a' + attrs + ' data-entry="ability|' + BattleLog.escapeHTML(ability.id === 'eldritchremedy' ? 'Eldritch Remedy' : ability.name) + '">';

		// name
		var name = ability.name;
		if (matchLength) {
			name = name.substr(0, matchStart) + '<b>' + name.substr(matchStart, matchLength) + '</b>' + name.substr(matchStart + matchLength);
		}
		buf += '<span class="col namecol">' + name + '</span> ';

		// error
		if (errorMessage) {
			buf += errorMessage + '</a></li>';
			return buf;
		}

		var fullDescription = Dex.getAbilityDescriptionLines(ability.desc || ability.shortDesc).map(function (line) { return '• ' + line; }).join('\n');
		var summary = ability.shortDesc;
		var components = this.renderAll ? Dex.getAbilityDisplayComponents(ability.id, Dex, passives, species) : [];
		var componentNames = components.map(function (id) { return Dex.abilities.get(id).name; }).join(' + ');
		if (componentNames) {
			fullDescription = 'Includes: ' + componentNames + '\n\n' + fullDescription;
			summary = Dex.getAbilityExtraSummary(summary, components);
		}
		buf += '<span class="col abilitydesccol" title="' + BattleLog.escapeHTML((componentNames ? componentNames + ': ' : '') + summary) + '">' +
			(componentNames ? '<strong class="ability-components">' + BattleLog.escapeHTML(componentNames) + '</strong>' : '') +
			(summary ? '<span class="ability-extra-effects">' + BattleLog.escapeHTML(summary) + '</span>' : '') + '</span> ';

		buf += '</a>';
		if (this.renderAll) buf += effectInfoButton(ability.name, ability.shortDesc, fullDescription, guide && guide.points);
		buf += '</li>';

		return buf;
	};
	Search.prototype.contextualMove = function (move) {
		return this.moveDisplaySet && move ? Dex.getTeambuilderMoveDisplay(move, this.moveDisplaySet, this.engine.dex) : move;
	};

	Search.prototype.renderMoveRow = function (move, matchStart, matchLength, errorMessage, attrs) {
		if (!attrs) attrs = '';
		if (!move) return '<li class="result">Unrecognized move</li>';
		if (this.contextualMove) move = this.contextualMove(move);
		var id = toID(move.name);
		if (Search.urlRoot) attrs += ' href="' + Search.urlRoot + 'moves/' + id + '" data-target="push"';
		var buf = '<li class="result' + ((move.signatureCharacters && move.signatureCharacters.length || Dex.isCustomSignature(move)) ? ' signaturemoveresult' : '') + '"><a' + attrs + ' data-entry="move|' + BattleLog.escapeHTML(move.name) + '">';

		// name
		var name = move.name;
		var tagStart = (name.substr(0, 12) === 'Hidden Power' ? 12 : 0);
		if (tagStart) name = name.substr(0, tagStart);
		if (matchLength) {
			name = name.substr(0, matchStart) + '<b>' + name.substr(matchStart, matchLength) + '</b>' + name.substr(matchStart + matchLength);
		}
		if (tagStart) {
			if (matchLength && matchStart + matchLength > tagStart) {
				if (matchStart < tagStart) {
					matchLength -= tagStart - matchStart;
					matchStart = tagStart;
				}
				name += '<small>' + move.name.substr(tagStart, matchStart - tagStart) + '<b>' + move.name.substr(matchStart, matchLength) + '</b>' + move.name.substr(matchStart + matchLength) + '</small>';
			} else {
				name += '<small>' + move.name.substr(tagStart) + '</small>';
			}
		}
		var hint = this.moveDisplaySet && Dex.getMegaMoveHint(move.id, this.moveDisplaySet, this.engine.dex);
		buf += '<span class="col movenamecol">' + name + (hint ? '<small class="mega-move-hint">' + BattleLog.escapeHTML(hint) + '</small>' : '') + '</span> ';

		// error
		if (errorMessage) {
			buf += errorMessage + '</a></li>';
			return buf;
		}

		// type
		buf += '<span class="col typecol">';
		buf += Dex.getTypeIcon(move.type);
		buf += '</span><span class="col movecategorycol">';
		buf += Dex.getCategoryIcon(move.category);
		buf += '</span> ';

		// power, accuracy, pp
		var pp = (move.pp === 1 || move.noPPBoosts ? move.pp : move.pp * 8 / 5);
		if (this.engine && this.engine.dex.gen < 3) pp = Math.min(61, pp);
		buf += '<span class="col labelcol">' + (move.category !== 'Status' ? ('<em>Power</em><br />' + (move.basePower || '&mdash;')) : '') + '</span> ';
		buf += '<span class="col widelabelcol"><em>Accuracy</em><br />' + (move.accuracy && move.accuracy !== true ? move.accuracy + '%' : '&mdash;') + '</span> ';
		buf += '<span class="col pplabelcol"><em>PP</em><br />' + pp + '</span> ';

		// desc
		buf += '<span class="col movedesccol">' + BattleLog.escapeHTML(move.shortDesc) + '</span> ';

		buf += '</a>';
		buf += '</li>';

		return buf;
	};
	Search.prototype.renderMoveRowInner = function (move, errorMessage) {
		if (this.contextualMove) move = this.contextualMove(move);
		var attrs = '';
		if (Search.urlRoot) attrs = ' href="' + Search.urlRoot + 'moves/' + toID(move.name) + '" data-target="push"';
		var buf = '<a' + attrs + ' data-entry="move|' + BattleLog.escapeHTML(move.name) + '">';

		// name
		var name = move.name;
		var tagStart = (name.substr(0, 12) === 'Hidden Power' ? 12 : 0);
		if (tagStart) name = name.substr(0, tagStart) + '<small>' + move.name.substr(tagStart) + '</small>';
		var hint = this.moveDisplaySet && Dex.getMegaMoveHint(move.id, this.moveDisplaySet, this.engine.dex);
		buf += '<span class="col movenamecol">' + name + (hint ? '<small class="mega-move-hint">' + BattleLog.escapeHTML(hint) + '</small>' : '') + '</span> ';

		// error
		if (errorMessage) {
			buf += errorMessage + '</a></li>';
			return buf;
		}

		// type
		buf += '<span class="col typecol">';
		buf += Dex.getTypeIcon(move.type);
		buf += '</span><span class="col movecategorycol">';
		buf += Dex.getCategoryIcon(move.category);
		buf += '</span> ';

		// power, accuracy, pp
		var pp = (move.pp === 1 || move.noPPBoosts ? move.pp : move.pp * 8 / 5);
		if (this.engine && this.engine.dex.gen < 3) pp = Math.min(61, pp);
		buf += '<span class="col labelcol">' + (move.category !== 'Status' ? ('<em>Power</em><br />' + (move.basePower || '&mdash;')) : '') + '</span> ';
		buf += '<span class="col widelabelcol"><em>Accuracy</em><br />' + (move.accuracy && move.accuracy !== true ? move.accuracy + '%' : '&mdash;') + '</span> ';
		buf += '<span class="col pplabelcol"><em>PP</em><br />' + pp + '</span> ';

		// desc
		buf += '<span class="col movedesccol">' + BattleLog.escapeHTML(move.shortDesc || move.desc) + '</span> ';

		buf += '</a>';

		return buf;
	};
	Search.prototype.renderTaggedMoveRow = function (move, tag, errorMessage) {
		if (this.contextualMove) move = this.contextualMove(move);
		var attrs = '';
		if (Search.urlRoot) attrs = ' href="' + Search.urlRoot + 'moves/' + toID(move.name) + '" data-target="push"';
		var buf = '<li class="result"><a' + attrs + ' data-entry="move|' + BattleLog.escapeHTML(move.name) + '">';

		// tag
		buf += '<span class="col tagcol">' + tag + '</span> ';

		// name
		var name = move.name;
		if (name.substr(0, 12) === 'Hidden Power') name = 'Hidden Power';
		var hint = this.moveDisplaySet && Dex.getMegaMoveHint(move.id, this.moveDisplaySet, this.engine.dex);
		buf += '<span class="col shortmovenamecol">' + name + (hint ? '<small class="mega-move-hint">' + BattleLog.escapeHTML(hint) + '</small>' : '') + '</span> ';

		// error
		if (errorMessage) {
			buf += errorMessage + '</a></li>';
			return buf;
		}

		// type
		buf += '<span class="col typecol">';
		buf += Dex.getTypeIcon(move.type);
		buf += '</span><span class="col movecategorycol">';
		buf += Dex.getCategoryIcon(move.category);
		buf += '</span> ';

		// power, accuracy, pp
		buf += '<span class="col labelcol">' + (move.category !== 'Status' ? ('<em>Power</em><br />' + (move.basePower || '&mdash;')) : '') + '</span> ';
		buf += '<span class="col widelabelcol"><em>Accuracy</em><br />' + (move.accuracy && move.accuracy !== true ? move.accuracy + '%' : '&mdash;') + '</span> ';
		buf += '<span class="col pplabelcol"><em>PP</em><br />' + (move.pp !== 1 ? move.pp * 8 / 5 : move.pp) + '</span> ';

		// desc
		buf += '<span class="col movedesccol">' + BattleLog.escapeHTML(move.shortDesc || move.desc) + '</span> ';

		buf += '</a></li>';

		return buf;
	};

	Search.prototype.renderTypeRow = function (type, matchStart, matchLength, errorMessage) {
		var attrs = '';
		if (Search.urlRoot) attrs = ' href="' + Search.urlRoot + 'types/' + toID(type.name) + '" data-target="push"';
		var buf = '<li class="result"><a' + attrs + ' data-entry="type|' + BattleLog.escapeHTML(type.name) + '">';

		// name
		var name = type.name;
		if (matchLength) {
			name = name.substr(0, matchStart) + '<b>' + name.substr(matchStart, matchLength) + '</b>' + name.substr(matchStart + matchLength);
		}
		buf += '<span class="col namecol">' + name + '</span> ';

		// type
		buf += '<span class="col typecol">';
		buf += Dex.getTypeIcon(type.name);
		buf += '</span> ';

		// error
		if (errorMessage) {
			buf += errorMessage + '</a></li>';
			return buf;
		}

		buf += '</a></li>';

		return buf;
	};
	Search.prototype.renderCategoryRow = function (category, matchStart, matchLength, errorMessage) {
		var attrs = '';
		if (Search.urlRoot) attrs = ' href="' + Search.urlRoot + 'categories/' + category.id + '" data-target="push"';
		var buf = '<li class="result"><a' + attrs + ' data-entry="category|' + BattleLog.escapeHTML(category.name) + '">';

		// name
		var name = category.name;
		if (matchLength) {
			name = name.substr(0, matchStart) + '<b>' + name.substr(matchStart, matchLength) + '</b>' + name.substr(matchStart + matchLength);
		}
		buf += '<span class="col namecol">' + name + '</span> ';

		// category
		buf += '<span class="col typecol">' + Dex.getCategoryIcon(category.name) + '</span> ';

		// error
		if (errorMessage) {
			buf += errorMessage + '</a></li>';
			return buf;
		}

		buf += '</a></li>';

		return buf;
	};
	Search.prototype.renderArticleRow = function (article, matchStart, matchLength, errorMessage) {
		var attrs = '';
		if (Search.urlRoot) attrs = ' href="' + Search.urlRoot + 'articles/' + article.id + '" data-target="push"';
		var isSearchType = (article.id === 'pokemon' || article.id === 'moves');
		if (isSearchType) attrs = ' href="' + article.id + '/" data-target="replace"';
		var buf = '<li class="result"><a' + attrs + ' data-entry="article|' + BattleLog.escapeHTML(article.name) + '">';

		// name
		var name = article.name;
		if (matchLength) {
			name = name.substr(0, matchStart) + '<b>' + name.substr(matchStart, matchLength) + '</b>' + name.substr(matchStart + matchLength);
		}
		buf += '<span class="col namecol">' + name + '</span> ';

		// article
		if (isSearchType) {
			buf += '<span class="col movedesccol">(search type)</span> ';
		} else {
			buf += '<span class="col movedesccol">(article)</span> ';
		}

		// error
		if (errorMessage) {
			buf += errorMessage + '</a></li>';
			return buf;
		}

		buf += '</a></li>';

		return buf;
	};
	Search.prototype.renderEggGroupRow = function (egggroup, matchStart, matchLength, errorMessage) {
		var attrs = '';
		if (Search.urlRoot) attrs = ' href="' + Search.urlRoot + 'egggroups/' + toID(egggroup.name) + '" data-target="push"';
		var buf = '<li class="result"><a' + attrs + ' data-entry="egggroup|' + BattleLog.escapeHTML(egggroup.name) + '">';

		// name
		var name = egggroup.name;
		if (matchLength) {
			name = name.substr(0, matchStart) + '<b>' + name.substr(matchStart, matchLength) + '</b>' + name.substr(matchStart + matchLength);
		}
		buf += '<span class="col namecol">' + name + '</span> ';

		// error
		if (errorMessage) {
			buf += errorMessage + '</a></li>';
			return buf;
		}

		buf += '</a></li>';

		return buf;
	};
	Search.prototype.renderTierRow = function (tier, matchStart, matchLength, errorMessage) {
		var attrs = '';
		if (Search.urlRoot) attrs = ' href="' + Search.urlRoot + 'tiers/' + toID(tier.name) + '" data-target="push"';
		var buf = '<li class="result"><a' + attrs + ' data-entry="tier|' + BattleLog.escapeHTML(tier.name) + '">';

		// name
		var name = tier.name;
		if (matchLength) {
			name = name.substr(0, matchStart) + '<b>' + name.substr(matchStart, matchLength) + '</b>' + name.substr(matchStart + matchLength);
		}
		buf += '<span class="col namecol">' + name + '</span> ';

		// error
		if (errorMessage) {
			buf += errorMessage + '</a></li>';
			return buf;
		}

		buf += '</a></li>';

		return buf;
	};

	Search.gen = 9;
	Search.renderRow = Search.prototype.renderRow;
	Search.renderPokemonRow = Search.prototype.renderPokemonRow;
	Search.renderTaggedPokemonRowInner = Search.prototype.renderTaggedPokemonRowInner;
	Search.renderItemRow = Search.prototype.renderItemRow;
	Search.renderAbilityRow = Search.prototype.renderAbilityRow;
	Search.renderMoveRow = Search.prototype.renderMoveRow;
	Search.renderMoveRowInner = Search.prototype.renderMoveRowInner;
	Search.renderTaggedMoveRow = Search.prototype.renderTaggedMoveRow;
	Search.renderTypeRow = Search.prototype.renderTypeRow;
	Search.renderCategoryRow = Search.prototype.renderCategoryRow;
	Search.renderEggGroupRow = Search.prototype.renderEggGroupRow;
	Search.renderTierRow = Search.prototype.renderTierRow;

	exports.BattleSearch = Search;

})(window, jQuery);

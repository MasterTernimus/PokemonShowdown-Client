/**
 * Search Results
 *
 * Code for displaying sesrch results from battle-dex-search.ts
 *
 * @author Guangcong Luo <guangcongluo@gmail.com>
 * @license AGPLv3
 */

class PSSearchResults extends preact.Component<{
	search: DexSearch, resultIndex?: number, windowing?: number | null, hideFilters?: boolean,
	onSelect?: (type: string | null, name: string, slot?: string, reverse?: boolean) => void,
}> {
	shownResults = 20;
	showMore = () => { this.shownResults += 40; this.forceUpdate(); };
	static renderFilters(search: DexSearch) {
		return search.filters?.map(([type, name]) => <button class="filter" data-filter={`${type}:${name}`}>
			{name} <i class="fa fa-times-circle" />
		</button>);
	}
	selectResult = (event: MouseEvent) => {
		if (!this.props.onSelect) return;
		const target = event.target as Element;
		const sort = target.closest<HTMLButtonElement>('button[data-sort]');
		const filter = target.closest<HTMLButtonElement>('button[data-filter]');
		if (sort || filter) {
			event.preventDefault(); event.stopPropagation();
			if (sort) this.props.search.toggleSort(sort.dataset.sort || '');
			if (filter) {
				const [type, name] = filter.dataset.filter!.split(':');
				this.props.search.removeFilter([type, name] as SearchFilter);
				this.props.search.find(this.props.search.query);
			}
			this.props.onSelect(null, ''); this.forceUpdate(); return;
		}
		const entry = target.closest<HTMLElement>('[data-entry]');
		if (!entry) return;
		event.preventDefault();
		event.stopPropagation();
		const [type, name, slot] = entry.dataset.entry!.split('|');
		if (!slot && this.props.search.addFilter([type, name])) { this.props.onSelect(null, ''); return; }
		this.props.onSelect(type, name, slot);
	};
	readonly URL_ROOT = `//${Config.routes.dex}/`;

	renderPokemonSortRow() {
		const search = this.props.search;
		const sortCol = search.sortCol;
		return <li class="result"><div class="sortrow">
			<button class={`sortcol numsortcol${!sortCol ? ' cur' : ''}`} data-sort="">{!sortCol ? 'Sort: ' : search.firstPokemonColumn}</button>
			<button class={`sortcol pnamesortcol${sortCol === 'name' ? ' cur' : ''}`} data-sort="name">Name</button>
			<button class={`sortcol typesortcol${sortCol === 'type' ? ' cur' : ''}`} data-sort="type">Types</button>
			<button class={`sortcol abilitysortcol${sortCol === 'ability' ? ' cur' : ''}`} data-sort="ability">Abilities</button>
			<button class={`sortcol statsortcol${sortCol === 'hp' ? ' cur' : ''}`} data-sort="hp">HP</button>
			<button class={`sortcol statsortcol${sortCol === 'atk' ? ' cur' : ''}`} data-sort="atk">Atk</button>
			<button class={`sortcol statsortcol${sortCol === 'def' ? ' cur' : ''}`} data-sort="def">Def</button>
			<button class={`sortcol statsortcol${sortCol === 'spa' ? ' cur' : ''}`} data-sort="spa">SpA</button>
			<button class={`sortcol statsortcol${sortCol === 'spd' ? ' cur' : ''}`} data-sort="spd">SpD</button>
			<button class={`sortcol statsortcol${sortCol === 'spe' ? ' cur' : ''}`} data-sort="spe">Spe</button>
			<button class={`sortcol statsortcol${sortCol === 'bst' ? ' cur' : ''}`} data-sort="bst">BST</button>
		</div></li>;
	}

	renderMoveSortRow() {
		const sortCol = this.props.search.sortCol;
		return <li class="result"><div class="sortrow">
			<button class={`sortcol movenamesortcol${sortCol === 'name' ? ' cur' : ''}`} data-sort="name">Name</button>
			<button class={`sortcol movetypesortcol${sortCol === 'type' ? ' cur' : ''}`} data-sort="type">Type</button>
			<button class={`sortcol movetypesortcol${sortCol === 'category' ? ' cur' : ''}`} data-sort="category">Cat</button>
			<button class={`sortcol powersortcol${sortCol === 'power' ? ' cur' : ''}`} data-sort="power">Pow</button>
			<button class={`sortcol accuracysortcol${sortCol === 'accuracy' ? ' cur' : ''}`} data-sort="accuracy">Acc</button>
			<button class={`sortcol ppsortcol${sortCol === 'pp' ? ' cur' : ''}`} data-sort="pp">PP</button>
		</div></li>;
	}

	renderPokemonRow(id: ID, matchStart: number, matchEnd: number, errorMessage?: preact.ComponentChildren) {
		const search = this.props.search;
		const pokemon = search.dex.species.get(id);
		if (!pokemon) return <li class="result">Unrecognized pokemon</li>;

		const choices = search.familyChoices?.get(id);
		if (choices) {
			return <li class="result family-member"><a href={`${this.URL_ROOT}pokemon/${id}`} data-target="push" data-entry={`pokemon|${pokemon.name}`}>
				<span class="family-icon" style={Dex.getPokemonIcon(id)}></span>
				<span class="family-name">{pokemon.name}</span>
				<span class="family-types">{pokemon.types.map(t =>
					<img src={`${Dex.resourcePrefix}sprites/types/${t}.png`} alt={t} height="14" width="32" />
				)}</span>
				<span class="family-choice">{choices.map(choice =>
					<span class="family-source"><small>{choice.slot}</small>{choice.ability}
						{choices.length > 1 && choice.role !== choice.ability && ' (' + choice.role + ')'}
					</span>
				)}</span>
				{errorMessage}
			</a></li>;
		}
		const hasFormeSuffix = !!pokemon.forme && pokemon.name.endsWith(pokemon.forme);
		let tagStart = hasFormeSuffix ? pokemon.name.length - pokemon.forme.length - 1 : 0;

		const stats = pokemon.baseStats;
		let bst = 0;
		for (const stat of Object.values(stats)) bst += stat;
		if (search.dex.gen < 2) bst -= stats['spd'];

		if (errorMessage) {
			return <li class="result"><a href={`${this.URL_ROOT}pokemon/${id}`} data-target="push" data-entry={`pokemon|${pokemon.name}`}>
				<span class="col numcol">{search.getTier(pokemon)}</span>

				<span class="col iconcol">
					<span style={Dex.getPokemonIcon(pokemon.id)}></span>
				</span>

				<span class="col pokemonnamecol">{this.renderName(pokemon.name, matchStart, matchEnd, tagStart)}</span>

				{errorMessage}
			</a></li>;
		}

		return <li class="result"><a href={`${this.URL_ROOT}pokemon/${id}`} data-target="push" data-entry={`pokemon|${pokemon.name}`}>
			<span class="col numcol">{search.getTier(pokemon)}</span>

			<span class="col iconcol">
				<span style={Dex.getPokemonIcon(pokemon.id)}></span>
			</span>

			<span class="col pokemonnamecol">{this.renderName(pokemon.name, matchStart, matchEnd, tagStart)}</span>

			<span class="col typecol">
				{pokemon.types.map(type =>
					<img src={`${Dex.resourcePrefix}sprites/types/${type}.png`} alt={type} height="14" width="32" class="pixelated" />
				)}
			</span>

			{search.dex.gen >= 3 && (pokemon.abilities['1'] ?
				<span class="col twoabilitycol"><span class="ability-name" title={pokemon.abilities['0']}>{pokemon.abilities['0']}</span><span class="ability-name" title={pokemon.abilities['1']}>{pokemon.abilities['1']}</span></span>
			:
				<span class="col abilitycol"><span class="ability-name" title={pokemon.abilities['0']}>{pokemon.abilities['0']}</span></span>
			)}
			{search.dex.gen >= 5 && (pokemon.abilities['S'] ?
				<span class={`col twoabilitycol${pokemon.unreleasedHidden ? ' unreleasedhacol' : ''}`}>{pokemon.abilities['H'] || ''}<br /><span class="ability-name" title={pokemon.abilities['S']}>{pokemon.abilities['S']}</span></span>
			: pokemon.abilities['H'] ?
				<span class={`col abilitycol${pokemon.unreleasedHidden ? ' unreleasedhacol' : ''}`}><span class="ability-name" title={pokemon.abilities['H']}>{pokemon.abilities['H']}</span></span>
			:
				<span class="col abilitycol"></span>
			)}

			<span class="col statcol"><em>HP</em><br />{stats.hp}</span>
			<span class="col statcol"><em>Atk</em><br />{stats.atk}</span>
			<span class="col statcol"><em>Def</em><br />{stats.def}</span>
			{search.dex.gen > 2 && <span class="col statcol"><em>SpA</em><br />{stats.spa}</span>}
			{search.dex.gen > 2 && <span class="col statcol"><em>SpD</em><br />{stats.spd}</span>}
			{search.dex.gen < 2 && <span class="col statcol"><em>Spc</em><br />{stats.spa}</span>}
			<span class="col statcol"><em>Spe</em><br />{stats.spe}</span>
			<span class="col bstcol"><em>BST<br />{bst}</em></span>
		</a></li>;
	}

	renderName(name: string, matchStart: number, matchEnd: number, tagStart?: number) {
		if (!matchEnd) {
			if (!tagStart) return name;
			return [
				name.slice(0, tagStart), <small>{name.slice(tagStart)}</small>,
			];
		}

		let output: preact.ComponentChild[];
		if (tagStart && matchStart >= tagStart) {
			output = [name];
		} else {
			output = [
				name.slice(0, matchStart),
				<b>{name.slice(matchStart, matchEnd)}</b>,
				name.slice(matchEnd, tagStart || name.length),
			];
			if (!tagStart) return output;
		}

		if (matchEnd && matchEnd > tagStart) {
			if (matchStart < tagStart) {
				matchStart = tagStart;
			}
			output.push(
				<small>{name.slice(tagStart, matchStart)}<b>{name.slice(matchStart, matchEnd)}</b>{name.slice(matchEnd)}</small>
			);
		} else {
			output.push(<small>{name.slice(tagStart)}</small>);
		}

		return output;
	}

	renderItemRow(id: ID, matchStart: number, matchEnd: number, errorMessage?: preact.ComponentChildren) {
		const search = this.props.search;
		const item = search.dex.items.get(id);
		if (!item) return <li class="result">Unrecognized item</li>;

		return <li class="result"><a href={`${this.URL_ROOT}items/${id}`} data-target="push" data-entry={`item|${item.name}`}>
			<span class="col itemiconcol">
				<span style={Dex.getItemIcon(item)}></span>
			</span>

			<span class="col namecol">{this.renderName(item.name, matchStart, matchEnd)}</span>

			{errorMessage}

			{!errorMessage && <span class="col itemdesccol">{item.shortDesc}</span>}
		</a></li>;
	}

	renderAbilityRow(id: ID, matchStart: number, matchEnd: number, errorMessage?: preact.ComponentChildren) {
		const search = this.props.search;
		const species = search.typedSearch?.species;
		const passives = species ? search.dex.species.get(species).passives : [];
		const ability = Dex.getAbilityDisplayDetails(search.dex.abilities.get(id), passives, species);
		if (!ability) return <li class="result">Unrecognized ability</li>;

		return <li class="result abilityresult"><a href={`${this.URL_ROOT}abilitys/${id}`} data-target="push" data-entry={`ability|${ability.name}`} title={ability.shortDesc}>
			<span class="col namecol">{this.renderName(ability.name, matchStart, matchEnd)}</span>

			{errorMessage}

			{!errorMessage && <span class="col abilitydesccol">{ability.shortDesc}</span>}
		</a></li>;
	}

	renderMoveRow(id: ID, matchStart: number, matchEnd: number, errorMessage?: preact.ComponentChildren) {
		const search = this.props.search;
		const slot = /^_(\d+)_(.*)$/.exec(id);
		if (slot && !slot[2]) return <li class="result"><a href="#" data-entry={`move||${slot[1]}`}>Empty move slot {slot[1]}</a></li>;
		if (slot) id = slot[2] as ID;
		const move = Dex.getTeambuilderMoveDisplay(search.dex.moves.get(id), search.typedSearch?.set, search.dex);
		if (!move) return <li class="result">Unrecognized move</li>;

		const megaHint = Dex.getMegaMoveHint(id, search.typedSearch?.set, search.dex);
		const entry = slot ? `move|${move.name}|${slot[1]}` : `move|${move.name}`;
		const tagStart = (move.name.startsWith('Hidden Power') ? 12 : 0);

		if (errorMessage) {
			return <li class="result"><a href={`${this.URL_ROOT}move/${id}`} data-target="push" data-entry={entry}>
				<span class="col movenamecol">{this.renderName(move.name, matchStart, matchEnd, tagStart)}{megaHint && <small class="mega-move-hint">{megaHint}</small>}</span>

				{errorMessage}
			</a></li>;
		}

		let pp = (move.pp === 1 || move.noPPBoosts ? move.pp : move.pp * 8 / 5);
		if (search.dex.gen < 3) pp = Math.min(61, pp);
		return <li class="result"><a href={`${this.URL_ROOT}move/${id}`} data-target="push" data-entry={entry}>
			<span class="col movenamecol">{this.renderName(move.name, matchStart, matchEnd, tagStart)}{megaHint && <small class="mega-move-hint">{megaHint}</small>}</span>

			<span class="col typecol">
				<img src={`${Dex.resourcePrefix}sprites/types/${move.type}.png`} alt={move.type} height="14" width="32" class="pixelated" />
				<img src={`${Dex.resourcePrefix}sprites/categories/${move.category}.png`} alt={move.category} height="14" width="32" class="pixelated" />
			</span>

			<span class="col labelcol">
				{move.category !== 'Status' ? [<em>Power</em>, <br />, `${move.basePower}` || '\u2014'] : ''}
			</span>
			<span class="col widelabelcol">
				<em>Accuracy</em><br />{move.accuracy && move.accuracy !== true ? `${move.accuracy}%` : '\u2014'}
			</span>
			<span class="col pplabelcol">
				<em>PP</em><br />{pp}
			</span>

			<span class="col movedesccol">{move.shortDesc}</span>

		</a></li>;
	}

	renderTypeRow(id: ID, matchStart: number, matchEnd: number, errorMessage?: preact.ComponentChildren) {
		const search = this.props.search;
		const name = id.charAt(0).toUpperCase() + id.slice(1);

		return <li class="result"><a href={`${this.URL_ROOT}types/${id}`} data-target="push" data-entry={`type|${name}`}>
			<span class="col namecol">{this.renderName(name, matchStart, matchEnd)}</span>

			<span class="col typecol">
				<img src={`${Dex.resourcePrefix}sprites/types/${name}.png`} alt={name} height="14" width="32" class="pixelated" />
			</span>

			{errorMessage}
		</a></li>;
	}

	renderCategoryRow(id: ID, matchStart: number, matchEnd: number, errorMessage?: preact.ComponentChildren) {
		const search = this.props.search;
		const name = id.charAt(0).toUpperCase() + id.slice(1);

		return <li class="result"><a href={`${this.URL_ROOT}categories/${id}`} data-target="push" data-entry={`category|${name}`}>
			<span class="col namecol">{this.renderName(name, matchStart, matchEnd)}</span>

			<span class="col typecol">
				<img src={`${Dex.resourcePrefix}sprites/categories/${name}.png`} alt={name} height="14" width="32" class="pixelated" />
			</span>

			{errorMessage}
		</a></li>;
	}

	renderArticleRow(id: ID, matchStart: number, matchEnd: number, errorMessage?: preact.ComponentChildren) {
		const search = this.props.search;
		const isSearchType = (id === 'pokemon' || id === 'moves');
		const name = (window.BattleArticleTitles && window.BattleArticleTitles[id]) ||
			(id.charAt(0).toUpperCase() + id.substr(1));

		return <li class="result"><a href={`${this.URL_ROOT}articles/${id}`} data-target="push" data-entry={`article|${name}`}>
			<span class="col namecol">{this.renderName(name, matchStart, matchEnd)}</span>

			<span class="col movedesccol">{isSearchType ? "(search type)" : "(article)"}</span>

			{errorMessage}
		</a></li>;
	}

	renderEggGroupRow(id: ID, matchStart: number, matchEnd: number, errorMessage?: preact.ComponentChildren) {
		const search = this.props.search;
		// very hardcode
		let name: string | undefined;
		if (id === 'humanlike') name = 'Human-Like';
		else if (id === 'water1') name = 'Water 1';
		else if (id === 'water2') name = 'Water 2';
		else if (id === 'water3') name = 'Water 3';
		if (name) {
			if (matchEnd > 5) matchEnd++;
		} else {
			name = id.charAt(0).toUpperCase() + id.slice(1);
		}

		return <li class="result"><a href={`${this.URL_ROOT}egggroups/${id}`} data-target="push" data-entry={`egggroup|${name}`}>
			<span class="col namecol">{this.renderName(name, matchStart, matchEnd)}</span>

			<span class="col movedesccol">(egg group)</span>

			{errorMessage}
		</a></li>;
	}

	renderTierRow(id: ID, matchStart: number, matchEnd: number, errorMessage?: preact.ComponentChildren) {
		const search = this.props.search;
		// very hardcode
		const tierTable: {[id: string]: string} = {
			uber: "Uber",
			caplc: "CAP LC",
			capnfe: "CAP NFE",
		};
		const name = tierTable[id] || id.toUpperCase();

		return <li class="result"><a href={`${this.URL_ROOT}tiers/${id}`} data-target="push" data-entry={`tier|${name}`}>
			<span class="col namecol">{this.renderName(name, matchStart, matchEnd)}</span>

			<span class="col movedesccol">(tier)</span>

			{errorMessage}
		</a></li>;
	}

	renderRow(row: SearchRow) {
		const search = this.props.search;
		const [type, id] = row;
		let matchStart = 0;
		let matchEnd = 0;
		if (row.length > 3) {
			matchStart = row[2]!;
			matchEnd = row[3]!;
		}

		let errorMessage: preact.ComponentChild = null;
		let label;
		if ((label = search.filterLabel(type))) { // tslint:disable-line
			errorMessage = <span class="col filtercol"><em>{label}</em></span>;
		} else if ((label = search.illegalLabel((type === 'move' ? id.replace(/^_\d+_/, '') : id) as ID))) { // tslint:disable-line
			errorMessage = <span class="col illegalcol"><em>{label}</em></span>;
		}

		switch (type) {
		case 'html':
			const sanitizedHTML = id.replace(/</g, '&lt;')
				.replace(/&lt;em>/g, '<em>').replace(/&lt;\/em>/g, '</em>')
				.replace(/&lt;strong>/g, '<strong>').replace(/&lt;\/strong>/g, '</strong>');
			return <li class="result">
				<p dangerouslySetInnerHTML={{__html: sanitizedHTML}}></p>
			</li>;
		case 'header':
			return <li class={search.familyRoles?.length ? 'result family-heading' : 'result'}><h3>{id.replace(/&eacute;/g, 'é')}</h3></li>;
		case 'sortpokemon':
			return this.renderPokemonSortRow();
		case 'sortmove':
			return this.renderMoveSortRow();
		case 'pokemon':
			return this.renderPokemonRow(id as ID, matchStart, matchEnd, errorMessage);
		case 'move':
			return this.renderMoveRow(id as ID, matchStart, matchEnd, errorMessage);
		case 'item':
			return this.renderItemRow(id as ID, matchStart, matchEnd, errorMessage);
		case 'ability':
			return this.renderAbilityRow(id as ID, matchStart, matchEnd, errorMessage);
		case 'type':
			return this.renderTypeRow(id as ID, matchStart, matchEnd, errorMessage);
		case 'egggroup':
			return this.renderEggGroupRow(id as ID, matchStart, matchEnd, errorMessage);
			case 'tier':
			return this.renderTierRow(id as ID, matchStart, matchEnd, errorMessage);
		case 'category':
			return this.renderCategoryRow(id as ID, matchStart, matchEnd, errorMessage);
		case 'article':
			return this.renderArticleRow(id as ID, matchStart, matchEnd, errorMessage);
		}
		return <li>Error: not found</li>;
	}

	render() {
		const search = this.props.search;
		const results = search.getDisplayResults();
		const limit =
			this.props.windowing === null
				? results.length
				: Math.max(this.props.windowing || this.shownResults, (this.props.resultIndex || 0) + 1);
		return <ul class="dexlist" onClick={this.selectResult}>
			{!this.props.hideFilters && search.filters && <p>
				Filters: {}
				{search.filters.map(([type, name]) =>
					<button class="filter" data-filter={`${type}:${name}`}>
						${name} <i class="fa fa-times-circle"></i>
					</button>
				)}
				{!search.query && <small style="color: #888">(backspace = delete filter)</small>}
			</p>}
			{results.slice(0, limit).map(result =>
				this.renderRow(result)
			)}
		{results.length > limit && <li><button class="button" onClick={this.showMore}>Show more results</button></li>}
		</ul>;
	}
}

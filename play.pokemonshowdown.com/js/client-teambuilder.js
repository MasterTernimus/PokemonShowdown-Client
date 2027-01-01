/* global Map */
(function (exports, $) {

	// this is a useful global
	var teams;

	exports.TeambuilderRoom = exports.Room.extend({
		type: 'teambuilder',
		title: 'Teambuilder',
		initialize: function () {
			teams = Storage.teams;

			// left menu
			this.$el.addClass('ps-room-light teambuilder-workspace').addClass('scrollable');
			if (!Storage.whenTeamsLoaded.isLoaded) {
				Storage.whenTeamsLoaded(this.update, this);
			}
			this.update();
			if (typeof Storage.prefs('uploadprivacy') !== 'undefined') {
				this.$('input[name=teamprivacy]').is('checked', Storage.prefs('uploadprivacy'));
			}
		},
		focus: function () {
			if (this.curTeam) {
				this.curTeam.iconCache = '!';
				this.curTeam.gen = this.getGen(this.curTeam.format);
				this.curTeam.dex = Dex.forGen(this.curTeam.gen);
				if (this.curTeam.format.includes('letsgo')) {
					this.curTeam.dex = Dex.mod('gen7letsgo');
				}
				if (this.curTeam.format.includes('bdsp')) {
					this.curTeam.dex = Dex.mod('gen8bdsp');
				}
				Storage.activeSetList = this.curSetList;
			}
		},
		blur: function () {
			if (this.saveFlag) {
				this.saveFlag = false;
				app.user.trigger('saveteams');
			}
		},
		events: {
			'input .setcol-moves input': function (event) { this.updateMoveHint(event.currentTarget); },
			'input .roster-species-search': 'searchRosterSpecies',
			'input .roster-import-text, .roster-import-name': 'cancelRosterImport',
			'change .roster-profile-select': 'rosterProfileChange',
			'change .roster-quick-select': 'rosterQuickChange',
			'change .roster-profile-filter': 'rosterFilterChange',
			'change .pokemon-picker-option': 'pokemonPickerChange',
			// team changes
			'change input.teamnameedit': 'teamNameChange',
			'click button.formatselect': 'selectFormat',
			'change input[name=nickname]': 'nicknameChange',

			// misc
			'click input[name=teamprivacy]': 'privacyChange',

			// details
			'change .detailsform input': 'detailsChange',
			'change .detailsform select': 'detailsChange',
			'submit .detailsform': 'detailsChange',
			'click .changeform' : 'altForm',
			'click .altform' : 'altForm',

			// stats
			'keyup .statform input.numform': 'statChange',
			'input .statform input[type=number].numform': 'statChange',
			'change select[name=nature]': 'natureChange',
			'change select[name=ivspread]': 'ivSpreadChange',
			'change .evslider': 'statSlided',
			'input .evslider': 'statSlide',

			// teambuilder events
			'click .utilichart a': 'chartClick',
			'keydown .chartinput': 'chartKeydown',
			'keyup .chartinput': 'chartKeyup',
			'focus .chartinput': 'chartFocus',
			'blur .chartinput': 'chartChange',
			'input .searchinput': 'searchChange',

			// drag/drop
			'click .team': 'edit',
			'click .selectFolder': 'selectFolder',
			'mouseover .team': 'mouseOverTeam',
			'mouseout .team': 'mouseOutTeam',
			'dragstart .team': 'dragStartTeam',
			'dragend .team': 'dragEndTeam',
			'dragenter .team': 'dragEnterTeam',
			'dragenter .folder .selectFolder': 'dragEnterFolder',
			'dragleave .folder .selectFolder': 'dragLeaveFolder',
			'dragexit .folder .selectFolder': 'dragExitFolder',

			// clipboard
			'click .teambuilder-clipboard-data .result': 'clipboardResultSelect',
			'click .teambuilder-clipboard-data': 'clipboardExpand',
			'blur .teambuilder-clipboard-data': 'clipboardShrink'
		},
		dispatchClick: function (e) {
			e.preventDefault();
			e.stopPropagation();
			if (this[e.currentTarget.value]) this[e.currentTarget.value](e);
		},
		back: function () {
			if (this.profilesView) {
				this.profilesView = false;
				this.update();
				if (this.curSet) this.updateChart(true);
				return;
			}
			if (this.exportMode) {
				if (this.curTeam) {
					this.curTeam.team = Storage.packTeam(this.curSetList);
					Storage.saveTeam(this.curTeam);
				}
				this.exportMode = false;
			} else if (this.curSet) {
				this.curSet = null;
				Storage.saveTeam(this.curTeam);
			} else if (this.curTeam) {
				this.curTeam.team = Storage.packTeam(this.curSetList);
				this.curTeam.iconCache = '';
				var team = this.curTeam;
				this.curTeam = null;
				Storage.activeSetList = this.curSetList = null;
				Storage.saveTeam(team);
			} else {
				return;
			}
			app.user.trigger('saveteams');
			this.update();
		},

		// the teambuilder has three views:
		// - team list (curTeam falsy)
		// - team view (curTeam exists, curSet falsy)
		// - set view (curTeam exists, curSet exists)

		curTeam: null,
		curTeamLoc: 0,
		curSet: null,
		curSetLoc: 0,

		// curFolder will have '/' at the end if it's a folder, but
		// it will be alphanumeric (so guaranteed no '/') if it's a
		// format
		// Special values:
		// '' -     show all
		// 'gen9' - show teams with no format
		// '/' -    show teams with no folder
		curFolder: '',
		curFolderKeep: '',
		curSearchVal: '',

		exportMode: false,
		formatResources: {},
		update: function () {
			if (this.profilesView) return this.showRosterProfiles();
			teams = Storage.teams;
			if (this.curTeam) {
				if (this.curTeam.format && !this.formatResources[this.curTeam.format]) {
					this.tryLoadFormatResource(this.curTeam.format);
				}
				if (this.curTeam.loaded === false || (this.curTeam.teamid && !this.curTeam.loaded)) {
					this.loadTeam();
					return this.updateTeamView();
				}
				this.ignoreEVLimits = (this.curTeam.gen < 3 ||
					((this.curTeam.format.includes('hackmons') || this.curTeam.format.endsWith('bh')) && this.curTeam.gen !== 6) ||
					this.curTeam.format.includes('metronomebattle'));
				if (this.curSet) {
					return this.updateSetView();
				}
				return this.updateTeamView();
			}
			return this.updateTeamInterface();
		},

		privacyChange: function (ev) {
			Storage.prefs('uploadprivacy', ev.currentTarget.checked);
		},

		loadTeam: function () {
			if (this.loadingTeam) return false;
			this.loadingTeam = true;
			var teambuilder = this;
			app.loadTeam(this.curTeam, function (team) {
				window.builderTeam = team;
				teambuilder.loadingTeam = false;
				teambuilder.curSetList = Storage.unpackTeam(team.team);
				Storage.activeSetList = teambuilder.curSetList;
				teambuilder.curTeam.team = Storage.packTeam(teambuilder.curSetList);
				teambuilder.updateTeamView();
			});
		},

		tryLoadFormatResource: function (format) {
			var teambuilder = this;
			if (format in teambuilder.formatResources) { // already loading, bypass
				return;
			}
			teambuilder.formatResources[format] = true; // true - loading, array - loaded
			$.get('https://www.smogon.com/dex/api/formats/by-ps-name/' + format, {}, function (data) {
				// if the data doesn't exist, set it to true so it stops trying to load it
				teambuilder.formatResources[format] = data || true;
				teambuilder.update();
			});
		},

		/*********************************************************
		 * Team list view
		 *********************************************************/

		deletedTeam: null,
		deletedTeamLoc: -1,
		updateTeamInterface: function () {
			this.destroySearch();
			this.deletedSet = null;
			this.deletedSetLoc = -1;

			var buf = '';

			if (this.exportMode) {
				if (this.curFolder) {
					buf = '<div class="pad"><button name="back" class="button"><i class="fa fa-chevron-left"></i> List</button></div>';
					buf += '<div class="teamedit"><textarea readonly class="textbox" rows="17">' + BattleLog.escapeHTML(Storage.exportFolder(this.curFolder)) + '</textarea></div>';
				} else {
					buf = '<div class="pad"><button name="back" class="button"><i class="fa fa-chevron-left"></i> List</button> <button name="saveBackup" class="savebutton button"><i class="fa fa-floppy-o"></i> Save</button></div>';
					buf += '<div class="teamedit"><textarea class="textbox" rows="17">';
					if (Storage.teams.length > 350) {
						buf += BattleLog.escapeHTML(Storage.getPackedTeams());
					} else {
						buf += BattleLog.escapeHTML(Storage.exportAllTeams());
					}
					buf += '</textarea></div>';
				}
				this.$el.html(buf);
				this.$('.teamedit textarea').focus().select();
				return;
			}

			if (!Storage.whenTeamsLoaded.isLoaded) {
				if (Storage.whenTeamsLoaded.error === 'stalled') {
					buf = '<div class="pad"><p class="message-error">We\'re having some trouble loading teams securely.</p>';
					buf += '<p>This is sometimes caused by antiviruses like Avast and BitDefender.</p>';
					buf += '<p><strong>If you\'re using Firefox and an antivirus:</strong> Your antivirus is trying to scan your teams, and a recent Firefox update doesn\'t let it. Turn off HTTPS scanning in your antivirus or uninstall your antivirus, and your teams will come back.</p>';
					buf += '<p>You can use the teambuilder insecurely, but any teams you\'ve saved securely won\'t be there.</p>';
					buf += '<p><button class="button" name="insecureUse">Use teambuilder insecurely</button></p></div>';
				} else if (Storage.whenTeamsLoaded.error) {
					buf = '<div class="pad"><p class="message-error">We got an error trying to load teams: ' + Storage.whenTeamsLoaded.error.message + '.</p>';
					buf += '<p>This might be because you didn\'t give us permission to load teams: on macOS, this is in System Preferences → Security &amp; Privacy → Privacy → Files and Folders → Pokemon Showdown</p></div>';
				} else {
					buf = '<div class="pad"><p>lol zarel this is a horrible teambuilder</p>';
					buf += '<p>that\'s because we\'re not done loading it...</p></div>';
				}
				this.$el.html(buf);
				return;
			}

			// folderpane
			buf = '<div class="folderpane">';
			buf += '</div>';

			// teampane
			buf += '<div class="teampane">';
			buf += '</div>';

			this.$el.html(buf);

			this.updateFolderList();
			this.updateTeamList();
		},
		insecureUse: function () {
			Storage.whenTeamsLoaded.load();
			this.updateTeamInterface();
		},
		updateFolderList: function () {
			var buf = '<div class="folderlist"><div class="folderlistbefore"></div>';

			buf += '<div class="folder' + (!this.curFolder ? ' cur"><div class="folderhack3"><div class="folderhack1"></div><div class="folderhack2"></div>' : '">') + '<div class="selectFolder" data-value="all"><em>(all)</em></div></div>' + (!this.curFolder ? '</div>' : '');
			var folderTable = {};
			var folders = [];
			if (Storage.teams) for (var i = -2; i < Storage.teams.length; i++) {
				if (i >= 0) {
					var folder = Storage.teams[i].folder;
					if (folder && !((folder + '/') in folderTable)) {
						folders.push('Z' + folder);
						folderTable[folder + '/'] = 1;
						if (!('/' in folderTable)) {
							folders.push('Z~');
							folderTable['/'] = 1;
						}
					}
				}

				var format;
				if (i === -2) {
					format = this.curFolderKeep;
				} else if (i === -1) {
					format = this.curFolder;
				} else {
					format = Storage.teams[i].format;
					if (!format) format = 'gen9';
				}
				if (!format) continue;
				if (format in folderTable) continue;
				folderTable[format] = 1;
				if (format.slice(-1) === '/') {
					folders.push('Z' + (format.slice(0, -1) || '~'));
					if (!('/' in folderTable)) {
						folders.push('Z~');
						folderTable['/'] = 1;
					}
					continue;
				}
				if (format === 'gen9') {
					folders.push('A~');
					continue;
				}
				switch (format.slice(0, 4)) {
				case 'gen1': format = 'I' + format.slice(4); break;
				case 'gen2': format = 'H' + format.slice(4); break;
				case 'gen3': format = 'G' + format.slice(4); break;
				case 'gen4': format = 'F' + format.slice(4); break;
				case 'gen5': format = 'E' + format.slice(4); break;
				case 'gen6': format = 'D' + format.slice(4); break;
				case 'gen7': format = 'C' + format.slice(4); break;
				case 'gen8': format = 'B' + format.slice(4); break;
				case 'gen9': format = 'A' + format.slice(4); break;
				default: format = 'X' + format; break;
				}
				folders.push(format);
			}
			folders.sort();
			var gen = '';
			var groups = new Map(), current = this.curFolder;
			var formatFolderBuf = '<div class="foldersep"></div>';
			formatFolderBuf += '<div class="folder"><div class="selectFolder" data-value="+"><i class="fa fa-plus"></i><em>(add format folder)</em></div></div>';
			for (var i = 0; i < folders.length; i++) {
				var format = folders[i];
				var newGen;
				switch (format.charAt(0)) {
				case 'I': newGen = '1'; break;
				case 'H': newGen = '2'; break;
				case 'G': newGen = '3'; break;
				case 'F': newGen = '4'; break;
				case 'E': newGen = '5'; break;
				case 'D': newGen = '6'; break;
				case 'C': newGen = '7'; break;
				case 'B': newGen = '8'; break;
				case 'A': newGen = '9'; break;
				case 'X': newGen = 'X'; break;
				case 'Z': newGen = '/'; break;
				}
				if (gen !== newGen) {
					gen = newGen;
					if (gen === '/') {
						buf += this.formatFolderGroups(groups) + formatFolderBuf;
						formatFolderBuf = '';
						buf += '<div class="foldersep"></div>';
						buf += '<div class="folder"><h3>Folders</h3></div>';
					}
				}
				var formatName;
				if (gen === '/') {
					formatName = format.slice(1);
					format = formatName + '/';
					if (formatName === '~') {
						formatName = '(uncategorized)';
						format = '/';
					} else {
						formatName = BattleLog.escapeHTML(formatName);
					}
					buf += '<div class="folder' + (this.curFolder === format ? ' cur"><div class="folderhack3"><div class="folderhack1"></div><div class="folderhack2"></div>' : '">') + '<div class="selectFolder" data-value="' + BattleLog.escapeHTML(format) + '"><i class="fa ' + (this.curFolder === format ? 'fa-folder-open' : 'fa-folder') + (format === '/' ? '-o' : '') + '"></i>' + formatName + '</div></div>' + (this.curFolder === format ? '</div>' : '');
					continue;
				}
				formatName = format.slice(1);
				if (formatName === '~') formatName = '';
				format = 'gen' + newGen + formatName;
				if (format.length === 4) formatName = '(uncategorized)';
				var info = window.BattleFormats && window.BattleFormats[format];
				var label = info && info.name ? info.name.replace(/^\[Gen \d+\]\s*/i, '') : formatName;
				var kind = /doubles/i.test(format) || info && info.gameType === 'doubles' ? 'Doubles' :
					/ffa|freeforall|multi/i.test(format) ? 'Other' : 'Singles';
				var heading = gen === '9' ? kind : (gen === 'X' ? 'Other formats' : 'Gen ' + gen);
				if (!groups.has(heading)) groups.set(heading, []);
				var group = groups.get(heading);
				group.push({id:format, name:label || format, current:current === format});
			}
			if (formatFolderBuf) buf += this.formatFolderGroups(groups) + formatFolderBuf;
			buf += '<div class="foldersep"></div>';
			buf += '<div class="folder"><div class="selectFolder" data-value="++"><i class="fa fa-plus"></i><em>(add folder)</em></div></div>';

			buf += '<div class="folderlistafter"></div></div>';

			this.$('.folderpane').html(buf);
		},
		formatFolderGroups: function (groups) {
			var html = '', esc = BattleLog.escapeHTML;
			groups.forEach(function (rows, heading) {
				var active = rows.some(function (row) { return row.current; });
				html += '<details class="team-format-group"' + (active ? ' open' : '') + '><summary>' +
					esc(heading) + ' <small>' + rows.length + '</small></summary>';
				rows.forEach(function (row) {
					html += '<div class="folder' + (row.current ? ' cur' : '') + '">' +
						'<div class="selectFolder" data-value="' + esc(row.id) + '" title="' + esc(row.name) + '">' +
						esc(row.name) + '</div></div>';
				});
				html += '</details>';
			});
			return html;
		},
		updateTeamList: function (resetScroll) {
			var teams = Storage.teams;
			var buf = '';

			// teampane
			buf += '<p class="team-library-link"><button class="button" name="showToolsManager">Library: names, sets & lists</button></p>';
			buf += this.clipboardHTML();

			var filterFormat = '';

			// filterFolder === undefined: show teams in any folder
			// filterFolder === '': show only teams that don't have a folder
			var filterFolder;

			var count = ' <small class="team-result-count" role="status"></small>';
			if (!this.curFolder) {
				buf += '<h2>All teams' + count + '</h2>';
			} else if (this.curFolder.slice(-1) === '/') {
				filterFolder = this.curFolder.slice(0, -1);
				if (filterFolder) {
					buf += '<h2><i class="fa fa-folder-open"></i> ' + BattleLog.escapeHTML(filterFolder) + count +
						' <button class="button small" style="margin-left:5px" name="renameFolder"><i class="fa fa-pencil"></i> Rename</button>' +
						' <button class="button small" style="margin-left:5px" name="promptDeleteFolder"><i class="fa fa-times"></i> Remove</button></h2>';
				} else {
					buf += '<h2><i class="fa fa-folder-open-o"></i> Teams not in any folders' + count + '</h2>';
				}
			} else {
				filterFormat = this.curFolder;
				buf += '<h2><i class="fa fa-folder-open-o"></i> ' + BattleLog.escapeHTML(filterFormat) + count + '</h2>';
			}

			var newTeamButtonText = "New Team";
			if (filterFolder) newTeamButtonText = "New Team in folder";
			if (filterFormat && filterFormat !== 'gen9') {
				newTeamButtonText = "New " + BattleLog.escapeFormat(filterFormat) + " Team";
			}
			var profileData = this.toolsData(true);
			if (!profileData.nicknames.length || (this.teamProfileFilter !== '-' &&
				!profileData.nicknames.some(function (p) { return p.id === this.teamProfileFilter; }, this))) {
				this.teamProfileFilter = '';
			}
			buf += '<p class="team-list-toolbar"><button name="newTop" value="team" class="button"><i class="fa fa-plus-circle"></i> ' + newTeamButtonText + '</button> ' +
				'<button name="newTop" value="box" class="button big"><i class="fa fa-archive"></i> New Box</button> ' +
				'<input type="search" id="teamSearchBar" name="search" class="textbox searchinput" value="' +
				BattleLog.escapeHTML(this.curSearchVal) + '" placeholder="Team, Pokémon, move, folder…" ' +
				'aria-label="Search teams by name, format, folder, Pokémon, item, ability or move"/>' +
				(profileData.nicknames.length ? this.nameProfileSelect('team-profile-filter', 'Filter teams by profile',
					'All profiles', this.teamProfileFilter, profileData.nicknames) : '') + '</p>';

			buf += '<ul class="teamlist">';
			var atLeastOne = false;

			try {
				if (!window.localStorage && !window.nodewebkit) buf += '<li>== CAN\'T SAVE ==<br /><small>Your browser doesn\'t support <code>localStorage</code> and can\'t save teams! Update to a newer browser.</small></li>';
			} catch (e) {
				buf += '<li>== CAN\'T SAVE ==<br /><small><code>Cookies</code> are disabled so you can\'t save teams! Enable them in your browser settings.</small></li>';
			}
			if (Storage.cantSave) buf += '<li>== CAN\'T SAVE ==<br /><small>You hit your browser\'s limit for team storage! Please backup them and delete some of them. Your teams won\'t be saved until you\'re under the limit again.</small></li>';
			if (!teams.length) {
				if (this.deletedTeamLoc >= 0) {
					buf += '<li><button name="undoDelete"><i class="fa fa-undo"></i> Undo Delete</button></li>';
				}
				buf += '<li><p><em>No saved teams yet. Choose New Team to get started.</em></p></li>';
			} else {

				for (var i = 0; i < teams.length + 1; i++) {
					if (i === this.deletedTeamLoc) {
						if (!atLeastOne) atLeastOne = true;
						buf += '<li><button name="undoDelete"><i class="fa fa-undo"></i> Undo Delete</button></li>';
					}
					if (i >= teams.length) break;

					var team = teams[i];

					if (team && !team.team && team.team !== '') {
						team = null;
					}
					if (!team) {
						buf += '<li>Error: A corrupted team was dropped</li>';
						teams.splice(i, 1);
						i--;
						if (this.deletedTeamLoc && this.deletedTeamLoc > i) this.deletedTeamLoc--;
						continue;
					}

					if (filterFormat && filterFormat !== (team.format || 'gen9')) continue;
					if (filterFolder !== undefined && filterFolder !== team.folder) continue;

					if (!atLeastOne) atLeastOne = true;
					var formatText = '';
					if (team.format) {
						formatText = '[' + team.format + '] ';
					}
					if (team.folder) formatText += team.folder + '/';

					// teams and boxes are <div>s rather than <button>s because Firefox doesn't
					// support dragging and dropping buttons.
					buf += '<li><div name="edit" data-value="' + i + '" class="team';
					if (team.capacity === 24) buf += ' pc-box';
					buf += '" draggable="true"><span class="team-list-title"><span class="team-list-format">' + BattleLog.escapeHTML(formatText) + '</span><strong>' + BattleLog.escapeHTML(team.name) + '</strong></span><small class="team-list-icons">';
					buf += Storage.getTeamIcons(team);
					buf += '</small></div><button name="edit" value="' + i + '"><i class="fa fa-pencil" aria-label="Edit" title="Edit (you can also just click on the team)"></i></button><button name="duplicate" value="' + i + '" title="Duplicate" aria-label="Duplicate"><i class="fa fa-clone"></i></button><button name="delete" value="' + i + '"><i class="fa fa-trash"></i> Delete</button></li>';

				}
				if (!atLeastOne) buf += '<li><p><em>No teams saved here yet.</em></p></li>';
			}
			buf += '<li class="no-team-matches" hidden>No matches. Try a different Pokémon, move or folder.</li>';

			buf += '</ul><p>';
			if (atLeastOne) {
				buf += '<button name="new" value="team" class="button"><i class="fa fa-plus-circle"></i> ' + newTeamButtonText + '</button> <button name="new" value="box" class="button"><i class="fa fa-archive"></i> New Box</button> ';
			}
			buf += '<button class="button" name="send" value="/teams">View teams uploaded to server</button>';
			buf += '</p>';

			if (window.nodewebkit) {
				buf += '<button name="revealFolder" class="button"><i class="fa fa-folder-open"></i> Reveal teams folder</button> <button name="reloadTeamsFolder" class="button"><i class="fa fa-refresh"></i> Reload teams files</button> <button name="backup" class="button"><i class="fa fa-upload"></i> Backup/Restore all teams</button>';
			} else if (this.curFolder) {
				buf += '<button name="backup" class="button"><i class="fa fa-upload"></i> Backup all teams from this folder</button>';
			} else if (atLeastOne) {
				buf += '<p><strong>Clearing your cookies (specifically, <code>localStorage</code>) will delete your teams.</strong> ';
				buf += '<span class="storage-warning">Browsers sometimes randomly clear cookies - you should upload your teams to the Showdown database ';
				buf += 'or make a backup yourself if you want to make sure you don\'t lose them.</span></p>';
				buf += '<button name="backup" class="button"><i class="fa fa-upload"></i> Backup/Restore all teams</button>';
				buf += '<p>If you want to clear your cookies or <code>localStorage</code>, you can use the Backup/Restore feature to save your teams as text first.</p>';
				var self = this;
				if (navigator.storage && navigator.storage.persisted) {
					navigator.storage.persisted().then(function (state) {
						self.updatePersistence(state);
					});
				}
			} else {
				buf += '<button name="backup" class="button"><i class="fa fa-upload"></i> Restore teams from backup</button>';
			}

			var $pane = this.$('.teampane');
			$pane.html(buf);
			this.filterTeamList();
			if (resetScroll) {
				$pane.scrollTop(0);
			} else if (this.teamScrollPos) {
				$pane.scrollTop(this.teamScrollPos);
				this.teamScrollPos = 0;
			}
		},
		filterTeamList: function () {
			// Keep original row indices, the search caret and the backup controls intact.
			var terms = this.curSearchVal.split(/[\s,]+/).map(function (word) { return toID(word); }).filter(Boolean);
			var visible = 0;
			var filter = this.teamProfileFilter, data = filter && this.toolsData(true);
			var rows = this.$('.teampane .teamlist .team[data-value]');
			rows.each(function () {
				var team = Storage.teams[this.getAttribute('data-value')];
				var match = !terms.length;
				if (!match) {
					var fields = [team.name, team.folder, team.format || 'gen9'];
					// Packed sets start with nickname, species, item, ability and moves.
					team.team.split(']').forEach(function (set) {
						fields.push.apply(fields, set.split('|', 5));
					});
					var index = fields.map(function (field) { return toID(field || ''); }).join(' ');
					match = terms.every(function (term) { return index.includes(term); });
				}
				if (match && filter) {
					var settings = data.teamProfiles && data.teamProfiles[window.TeambuilderTools.teamKey(team)];
					match = filter === '-' ? !settings || !data.nicknames.some(function (p) { return p.id === settings.id; }) :
						!!settings && settings.id === filter;
				}
				this.parentNode.hidden = !match;
				if (match) visible++;
			});
			this.$('.team-result-count').text('(' + visible + (terms.length || filter ? ' of ' + rows.length : '') + ')');
			this.$('.no-team-matches').prop('hidden', !rows.length || !!visible);
		},
		updatePersistence: function (state) {
			if (state) {
				this.$('.storage-warning').html('');
				return;
			}
		},
		greeting: function (answer, button) {
			var buf = '<p><strong>' + $(button).html() + '</p></strong>';
			if (answer === 'N') {
				buf += '<p>Aww, that\'s too bad. :( I hope playing on Pok&eacute;mon Showdown today can help cheer you up!</p>';
			} else if (answer === 'Y') {
				buf += '<p>Cool! I just added some pretty cool teambuilder features, so I\'m pretty happy, too. Did you know you can drag and drop teams to different format-folders? You can also drag and drop them to and from your computer (works best in Chrome).</p>';
				buf += '<p><button class="button" name="greeting" value="W"><i class="fa fa-question-circle"></i> Wait, who are you? Talking to a teambuilder is weird.</button></p>';
			} else if (answer === 'W') {
				buf += '<p>Oh, I\'m Zarel! I made a Credits button for this...</p>';
				buf += '<div class="menugroup"><p><a href="//pokemonshowdown.com/credits" target="_blank"><button class="button mainmenu4"><i class="fa fa-info-circle"></i> Credits</button></a></p></div>';
				buf += '<p>Isn\'t it pretty? Matches your background and everything. It used to be in the Main Menu but we had to get rid of it to save space.</p>';
				buf += '<p>Speaking of, you should try <button class="button" name="background"><i class="fa fa-picture-o"></i> changing your background</button>.';
				buf += '<p><button class="button" name="greeting" value="B"><i class="fa fa-hand-pointer-o"></i> You might be having too much fun with these buttons and icons</button></p>';
			} else if (answer === 'B') {
				buf += '<p>I paid good money for those icons! I need to get my money\'s worth!</p>';
				buf += '<p><button class="button" name="greeting" value="WR"><i class="fa fa-exclamation-triangle"></i> Wait, really?</button></p>';
			} else if (answer === 'WR') {
				buf += '<p>No, they were free. That just makes it easier to get my money\'s worth. Let\'s play rock paper scissors!</p>';
				buf += '<p><button class="button" name="greeting" value="RR"><i class="fa fa-hand-rock-o"></i> Rock</button> <button class="button" name="greeting" value="RP"><i class="fa fa-hand-paper-o"></i> Paper</button> <button class="button" name="greeting" value="RS"><i class="fa fa-hand-scissors-o"></i> Scissors</button> <button class="button" name="greeting" value="RL"><i class="fa fa-hand-lizard-o"></i> Lizard</button> <button class="button" name="greeting" value="RK"><i class="fa fa-hand-spock-o"></i> Spock</button></p>';
			} else if (answer[0] === 'R') {
				buf += '<p>I play laser, I win. <i class="fa fa-hand-o-left"></i></p>';
				buf += '<p><button class="button" name="greeting" value="YC"><i class="fa fa-thumbs-o-down"></i> You can\'t do that!</button></p>';
			} else if (answer === 'SP') {
				buf += '<p>Okay, sure. I warn you, I\'m using the same RNG that makes Stone Edge miss for you.</p>';
				buf += '<p><button class="button" name="greeting" value="SP3"><i class="fa fa-caret-square-o-right"></i> I want to play Rock Paper Scissors</button> <button class="button" name="greeting" value="SP5"><i class="fa fa-caret-square-o-right"></i> I want to play Rock Paper Scissors Lizard Spock</button></p>';
			} else if (answer === 'SP3') {
				buf += '<p><button class="button" name="greeting" value="PR3"><i class="fa fa-hand-rock-o"></i> Rock</button> <button class="button" name="greeting" value="PP3"><i class="fa fa-hand-paper-o"></i> Paper</button> <button class="button" name="greeting" value="PS3"><i class="fa fa-hand-scissors-o"></i> Scissors</button></p>';
			} else if (answer === 'SP5') {
				buf += '<p><button class="button" name="greeting" value="PR5"><i class="fa fa-hand-rock-o"></i> Rock</button> <button class="button" name="greeting" value="PP5"><i class="fa fa-hand-paper-o"></i> Paper</button> <button class="button" name="greeting" value="PS5"><i class="fa fa-hand-scissors-o"></i> Scissors</button> <button class="button" name="greeting" value="PL5"><i class="fa fa-hand-lizard-o"></i> Lizard</button> <button class="button" name="greeting" value="PK5"><i class="fa fa-hand-spock-o"></i> Spock</button></p>';
			} else if (answer[0] === 'P') {
				var rpsChart = {
					R: 'rock',
					P: 'paper',
					S: 'scissors',
					L: 'lizard',
					K: 'spock'
				};
				var rpsWinChart = {
					SP: 'cuts',
					SL: 'decapitates',
					PR: 'covers',
					PK: 'disproves',
					RL: 'crushes',
					RS: 'crushes',
					LK: 'poisons',
					LP: 'eats',
					KS: 'smashes',
					KR: 'vaporizes'
				};
				var my = ['R', 'P', 'S', 'L', 'K'][Math.floor(Math.random() * Number(answer[2]))];
				var your = answer[1];
				buf += '<p>I play <i class="fa fa-hand-' + rpsChart[my] + '-o"></i> ' + rpsChart[my] + '!</p>';
				if ((my + your) in rpsWinChart) {
					buf += '<p>And ' + rpsChart[my] + ' ' + rpsWinChart[my + your] + ' ' + rpsChart[your] + ', so I win!</p>';
				} else if ((your + my) in rpsWinChart) {
					buf += '<p>But ' + rpsChart[your] + ' ' + rpsWinChart[your + my] + ' ' + rpsChart[my] + ', so you win...</p>';
				} else {
					buf += '<p>We played the same thing, so it\'s a tie.</p>';
				}
				if (!this.rpsScores || !this.rpsScores.length) {
					this.rpsScores = ['pi', '$3.50', '9.80665 m/s<sup>2</sup>', '28°C', '百万点', '<i class="fa fa-bitcoin"></i>0.0000174', '<s>priceless</s> <i class="fa fa-cc-mastercard"></i> MasterCard', '127.0.0.1', 'C&minus;, see me after class'];
				}
				var score = this.rpsScores.splice(Math.floor(Math.random() * this.rpsScores.length), 1)[0];
				buf += '<p>Score: ' + score + '</p>';
				buf += '<p><button class="button" name="greeting" value="SP' + answer[2] + '"><i class="fa fa-caret-square-o-right"></i> I demand a rematch!</button></p>';
			} else if (answer === 'YC') {
				buf += '<p>Okay, then I play peace sign <i class="fa fa-hand-peace-o"></i>, everyone signs a peace treaty, ending the war and ushering in a new era of prosperity.</p>';
				buf += '<p><button class="button" name="greeting" value="SP"><i class="fa fa-caret-square-o-right"></i> I wanted to play for real...</button></p>';
			}
			$(button).parent().replaceWith(buf);
		},
		background: function () {
			app.addPopup(CustomBackgroundPopup);
		},
		selectFolder: function (format) {
			if (format && format.currentTarget) {
				var e = format;
				format = $(e.currentTarget).data('value');
				e.preventDefault();
				if (format === '+') {
					e.stopImmediatePropagation();
					var self = this;
					app.addPopup(FormatPopup, {format: '', sourceEl: e.currentTarget, selectType: 'teambuilder', onselect: function (newFormat) {
						self.selectFolder(newFormat);
					}});
					return;
				}
				if (format === '++') {
					e.stopImmediatePropagation();
					var self = this;
					// app.addPopupPrompt("Folder name:", "Create folder", function (newFormat) {
					// 	self.selectFolder(newFormat + '/');
					// });
					app.addPopup(PromptPopup, {message: "Folder name:", button: "Create folder", sourceEl: e.currentTarget, callback: function (name) {
						name = $.trim(name);
						if (name.indexOf('/') >= 0 || name.indexOf('\\') >= 0) {
							app.addPopupMessage("Names can't contain slashes, since they're used as a folder separator.");
							name = name.replace(/[\\\/]/g, '');
						}
						if (name.indexOf('|') >= 0) {
							app.addPopupMessage("Names can't contain the character |, since they're used for storing teams.");
							name = name.replace(/\|/g, '');
						}
						if (!name) return;
						self.selectFolder(name + '/');
					}});
					return;
				}
			} else {
				this.curFolderKeep = format;
			}
			this.curFolder = (format === 'all' ? '' : format);
			this.updateFolderList();
			this.updateTeamList(true);
		},
		renameFolder: function () {
			if (!this.curFolder) return;
			if (this.curFolder.slice(-1) !== '/') return;
			var oldFolder = this.curFolder.slice(0, -1);
			var self = this;
			app.addPopup(PromptPopup, {message: "Folder name:", button: "Rename folder", value: oldFolder, callback: function (name) {
				name = $.trim(name);
				if (name.indexOf('/') >= 0 || name.indexOf('\\') >= 0) {
					app.addPopupMessage("Names can't contain slashes, since they're used as a folder separator.");
					name = name.replace(/[\\\/]/g, '');
				}
				if (name.indexOf('|') >= 0) {
					app.addPopupMessage("Names can't contain the character |, since they're used for storing teams.");
					name = name.replace(/\|/g, '');
				}
				if (!name) return;
				if (name === oldFolder) return;
				for (var i = 0; i < Storage.teams.length; i++) {
					var team = Storage.teams[i];
					if (team.folder !== oldFolder) continue;
					team.folder = name;
					if (window.nodewebkit) Storage.saveTeam(team);
				}
				if (!window.nodewebkit) Storage.saveTeams();
				self.selectFolder(name + '/');
			}});
		},
		promptDeleteFolder: function () {
			app.addPopup(DeleteFolderPopup, {folder: this.curFolder, room: this});
		},
		deleteFolder: function (format, addName) {
			if (format.slice(-1) !== '/') return;
			var oldFolder = format.slice(0, -1);
			if (this.curFolderKeep === oldFolder) {
				this.curFolderKeep = '';
			}
			for (var i = 0; i < Storage.teams.length; i++) {
				var team = Storage.teams[i];
				if (team.folder !== oldFolder) continue;
				team.folder = '';
				if (addName) team.name = oldFolder + ' ' + team.name;
				if (window.nodewebkit) Storage.saveTeam(team);
			}
			if (!window.nodewebkit) Storage.saveTeams();
			this.selectFolder('/');
		},
		show: function () {
			Room.prototype.show.apply(this, arguments);
			var $teamwrapper = this.$('.teamwrapper');
			var width = $(window).width();
			if (!$teamwrapper.length) return;
			$teamwrapper.css('transform', 'none').removeClass('scaled');
			if (this.search && this.curChartType in this.searchChartTypes) this.search.updateScroll();
		},
		hide: function () {
			if (this.search) this.search.pauseRendering();
			Room.prototype.hide.apply(this, arguments);
		},
		// button actions
		revealFolder: function () {
			Storage.revealFolder();
		},
		reloadTeamsFolder: function () {
			Storage.nwLoadTeams();
		},
		edit: function (i) {
			this.teamScrollPos = this.$('.teampane').scrollTop();
			if (i && i.currentTarget) {
				i = $(i.currentTarget).data('value');
			}
			i = +i;
			this.curTeam = teams[i];
			this.curTeam.iconCache = '!';
			this.curTeam.gen = this.getGen(this.curTeam.format);
			this.curTeam.dex = Dex.forGen(this.curTeam.gen);
			if (this.curTeam.format.includes('letsgo')) {
				this.curTeam.dex = Dex.mod('gen7letsgo');
			}
			if (this.curTeam.format.includes('bdsp')) {
				this.curTeam.dex = Dex.mod('gen8bdsp');
			}
			Storage.activeSetList = this.curSetList = Storage.unpackTeam(this.curTeam.team);
			this.curTeamIndex = i;
			this.update();
		},
		"delete": function (i) {
			i = +i;
			this.deletedTeamLoc = i;
			this.deletedTeam = teams.splice(i, 1)[0];
			for (var room in app.rooms) {
				var selection = app.rooms[room].$('button.teamselect').val();
				if (!selection || selection === 'random') continue;
				var obj = app.rooms[room].id === "" ? app.rooms[room] : app.rooms[room].tournamentBox;
				if (i < obj.curTeamIndex) {
					obj.curTeamIndex--;
				} else if (i === obj.curTeamIndex) {
					obj.curTeamIndex = -1;
				}
			}
			Storage.deleteTeam(this.deletedTeam);
			app.user.trigger('saveteams');
			this.updateTeamList();
		},
		undoDelete: function () {
			if (this.deletedTeamLoc >= 0) {
				teams.splice(this.deletedTeamLoc, 0, this.deletedTeam);
				for (var room in app.rooms) {
					var selection = app.rooms[room].$('button.teamselect').val();
					if (!selection || selection === 'random') continue;
					var obj = app.rooms[room].id === "" ? app.rooms[room] : app.rooms[room].tournamentBox;
					if (this.deletedTeamLoc < obj.curTeamIndex + 1) {
						obj.curTeamIndex++;
					} else if (obj.curTeamIndex === -1) {
						obj.curTeamIndex = this.deletedTeamLoc;
					}
				}
				var undeletedTeam = this.deletedTeam;
				this.deletedTeam = null;
				this.deletedTeamLoc = -1;
				Storage.saveTeam(undeletedTeam);
				app.user.trigger('saveteams');
				this.update();
			}
		},
		saveBackup: function () {
			Storage.deleteAllTeams();
			Storage.importTeam(this.$('.teamedit textarea').val(), true);
			teams = Storage.teams;
			Storage.saveAllTeams();
			for (var room in app.rooms) {
				var selection = app.rooms[room].$('button.teamselect').val();
				if (!selection || selection === 'random') continue;
				var obj = app.rooms[room].id === "" ? app.rooms[room] : app.rooms[room].tournamentBox;
				obj.curTeamIndex = 0;
			}
			this.back();
		},
		"new": function (type) {
			var newTeam = this.createTeam(null, type === "box");

			teams.push(newTeam);
			this.edit(teams.length - 1);
		},
		newTop: function (type) {
			var newTeam = this.createTeam(null, type === "box");
			teams.unshift(newTeam);
			for (var room in app.rooms) {
				var selection = app.rooms[room].$('button.teamselect').val();
				if (!selection || selection === 'random') continue;
				var obj = app.rooms[room].id === "" ? app.rooms[room] : app.rooms[room].tournamentBox;
				obj.curTeamIndex++;
			}
			this.edit(0);
		},
		duplicate: function (i) {
			var newTeam = this.createTeam(i ? teams[i] : null);
			teams.unshift(newTeam);
			for (var room in app.rooms) {
				var selection = app.rooms[room].$('button.teamselect').val();
				if (!selection || selection === 'random') continue;
				var obj = app.rooms[room].id === "" ? app.rooms[room] : app.rooms[room].tournamentBox;
				obj.curTeamIndex++;
			}
			this.edit(0);
		},
		createTeam: function (orig, isBox) {
			var newTeam;
			if (orig) {
				newTeam = {
					name: 'Copy of ' + orig.name,
					format: orig.format,
					team: orig.team,
					capacity: orig.capacity,
					folder: orig.folder,
					iconCache: ''
				};
			} else {
				var format = this.curFolder || 'gen9';
				var folder = '';
				if (format && format.charAt(format.length - 1) === '/') {
					folder = format.slice(0, -1);
					format = 'gen9';
				}
				newTeam = {
					name: (isBox ? 'Box ' : 'Untitled ') + (teams.length + 1),
					format: format,
					team: '',
					capacity: isBox ? 24 : 6,
					folder: folder,
					iconCache: ''
				};
			}
			// work around Opera 42-45 crashing when persist() is called
			if (navigator.storage && navigator.storage.persist && !/ OPR\/4[0-5]/.test(navigator.userAgent)) {
				var self = this;
				navigator.storage.persist().then(function (state) {
					self.updatePersistence(state);
				});
			}

			return newTeam;
		},
		"import": function () {
			if (this.exportMode) return this.back();
			this.exportMode = true;
			if (!this.curTeam) {
				this['new']();
			} else {
				this.update();
			}
		},
		backup: function () {
			this.curTeam = null;
			this.curSetList = null;
			this.exportMode = true;
			this.update();
		},
		psExport: function () {
			var cmd = '/teams ';
			cmd += this.curTeam.teamid ? 'update' : 'save';
			// teamName, formatid, rawPrivacy, rawTeam
			var buf = [];
			if (this.curTeam.teamid) buf.push(this.curTeam.teamid);
			buf.push(this.curTeam.name);
			buf.push(this.curTeam.format);
			buf.push(this.$('input[name=teamprivacy]').get(0).checked ? 1 : 0);
			var team = Storage.exportTeam(this.curSetList, this.curTeam.gen, false);
			if (!team) return app.addPopupMessage("Add a Pokémon to your team before uploading it!");
			buf.push(team);
			app.send(cmd + " " + buf.join(', '));
			this.exported = true;
			$('button[name=psExport]').addClass('disabled');
			$('button[name=psExport]')[0].disabled = true;
			$('label[name=editMessage]').hide();
		},
		pokepasteExport: function (type) {
			var sets = this.withProfileNames(this.curSetList, this.$('.paste-name-profile').val());
			var team = Storage.exportTeam(sets, this.curTeam.gen, type === 'openteamsheet');
			if (!team) return app.addPopupMessage("Add a Pokémon to your team before uploading it!");
			document.getElementById("pasteData").value = team;
			document.getElementById("pasteTitle").value = this.curTeam.name;
			if (type === 'openteamsheet') {
				document.getElementById("pasteTitle").value += " (OTS)";
			}
			document.getElementById("pasteAuthor").value = app.user.get('name');
			if (this.curTeam.format !== 'gen9') {
				document.getElementById("pasteNotes").value = "Format: " + this.curTeam.format;
			}
			document.getElementById("pokepasteForm").submit();
		},

		// drag and drop

		// because of a bug in Chrome and Webkit:
		//   https://code.google.com/p/chromium/issues/detail?id=410328
		// we can't use CSS :hover
		mouseOverTeam: function (e) {
			if (!e.currentTarget.className.endsWith('team-hover')) e.currentTarget.className += ' team-hover';
		},
		mouseOutTeam: function (e) {
			if (e.currentTarget.className.endsWith('team-hover')) e.currentTarget.className = e.currentTarget.className.slice(0, -11);
		},
		dragStartTeam: function (e) {
			var dataTransfer = e.originalEvent.dataTransfer;

			dataTransfer.effectAllowed = 'copyMove';

			dataTransfer.setData("text/plain", "Team " + e.currentTarget.dataset.value);

			var team = Storage.teams[e.currentTarget.dataset.value];
			var filename = team.name;
			if (team.format) filename = '[' + team.format + '] ' + filename;
			filename = $.trim(filename).replace(/[\\\/]+/g, '') + '.txt';
			var urlprefix = "data:text/plain;base64,";
			if (document.location.protocol === 'https:') {
				// Chrome is dumb and doesn't support data URLs in HTTPS
				urlprefix = "https://" + Config.routes.client + "/action.php?act=dlteam&team=";
			}
			var contents = Storage.exportTeam(team.team, team.gen).replace(/\n/g, '\r\n');
			var downloadurl = "text/plain:" + filename + ":" + urlprefix + encodeURIComponent(window.btoa(unescape(encodeURIComponent(contents))));
			dataTransfer.setData("DownloadURL", downloadurl);

			app.dragging = e.currentTarget;
			app.draggingRoom = this.id;
			app.draggingLoc = parseInt(e.currentTarget.dataset.value, 10);
			var elOffset = $(e.currentTarget).offset();
			app.draggingOffsetX = e.originalEvent.pageX - elOffset.left;
			app.draggingOffsetY = e.originalEvent.pageY - elOffset.top;
			this.finalOffset = null;
			setTimeout(function () {
				$(e.currentTarget).parent().addClass('dragging');
			}, 0);
		},
		dragEndTeam: function (e) {
			this.finishDrop();
		},
		finishDrop: function () {
			var teamEl = app.dragging;
			app.dragging = null;
			var originalLoc = parseInt(teamEl.dataset.value, 10);
			if (isNaN(originalLoc)) {
				throw new Error("drag failed");
			}
			var newLoc = Math.floor(app.draggingLoc);
			if (app.draggingLoc < originalLoc) newLoc += 1;
			var team = Storage.teams[originalLoc];
			var edited = false;
			if (newLoc !== originalLoc) {
				Storage.teams.splice(originalLoc, 1);
				Storage.teams.splice(newLoc, 0, team);
				for (var room in app.rooms) {
					var selection = app.rooms[room].$('button.teamselect').val();
					if (!selection || selection === 'random') continue;
					var obj = app.rooms[room].id === "" ? app.rooms[room] : app.rooms[room].tournamentBox;
					if (originalLoc === obj.curTeamIndex) {
						obj.curTeamIndex = newLoc;
					} else if (originalLoc > obj.curTeamIndex && newLoc <= obj.curTeamIndex) {
						obj.curTeamIndex++;
					} else if (originalLoc < obj.curTeamIndex && newLoc >= obj.curTeamIndex) {
						obj.curTeamIndex--;
					}
				}
				edited = true;
			}

			// possibly half-works-around a hover issue in
			this.$('.teamlist').css('pointer-events', 'none');
			$(teamEl).parent().removeClass('dragging');

			if (app.draggingFolder) {
				var $folder = $(app.draggingFolder);
				app.draggingFolder = null;
				var $plusOneFolder = $folder.find('.plusonefolder');
				$folder.removeClass('active');
				if (!$plusOneFolder.length) {
					$folder.prepend('<strong style="float:right;margin-right:3px;padding:0 2px;border-radius:3px;background:#CC8500;color:white" class="plusonefolder">+1</strong>');
				} else {
					var count = Number($plusOneFolder.text().substr(1)) + 1;
					$plusOneFolder.text('+' + count);
				}
				var format = $folder.data('value');
				if (format.slice(-1) === '/') {
					team.folder = format.slice(0, -1);
				} else {
					team.format = format;
				}
				edited = true;
			}
			this.updateTeamList();

			if (edited) {
				Storage.saveTeam(team);
				app.user.trigger('saveteams');
				this.exported = false;
				$('button[name=psExport]').removeClass('disabled');
				$('button[name=psExport]')[0].disabled = false;
				$('label[name=editMessage]').show();
			}

			// We're going to try to animate the team settling into its new position

			if (this.finalOffset) {
				// event.pageY and event.pageX are buggy on literally every browser:

				//   in Chrome:
				// event.pageX|pageY is the position of the bottom left corner of the draggable, instead
				// of the mouse position

				//   in Safari:
				// window.innerHeight * 2 - window.outerHeight - event.pageY is the mouse position
				// No, I don't understand what's going on, either, but unsurprisingly this fails utterly
				// if the page is zoomed.

				//   in Firefox:
				// event.pageX|pageY are straight-up unsupported

				// if you don't believe me, uncomment and see for yourself:
				// console.log('x,y = ' + [e.originalEvent.x, e.originalEvent.y]);
				// console.log('screenX,screenY = ' + [e.originalEvent.screenX, e.originalEvent.screenY]);
				// console.log('clientX,clientY = ' + [e.originalEvent.clientX, e.originalEvent.clientY]);
				// console.log('pageX,pageY = ' + [e.originalEvent.pageX, e.originalEvent.pageY]);

				// Because of this, we're just going to steal the values from the drop event, where
				// everything is sane.

				var $newTeamEl = this.$('.team[data-value=' + newLoc + ']');
				if (!$newTeamEl.length) return;
				var finalPos = $newTeamEl.offset();
				$newTeamEl.css('transform', 'translate(' + (this.finalOffset[0] - finalPos.left) + 'px, ' + (this.finalOffset[1] - finalPos.top) + 'px)');
				setTimeout(function () {
					$newTeamEl.css('transition', 'transform 0.15s');
					// it's 2015 and Safari doesn't support unprefixed transition!!!
					$newTeamEl.css('-webkit-transition', '-webkit-transform 0.15s');
					$newTeamEl.css('transform', 'translate(0px, 0px)');
				});
			}
		},
		dragEnterTeam: function (e) {
			if (!app.dragging) return;
			var $draggingLi = $(app.dragging).parent();
			this.dragLeaveFolder();
			if (e.currentTarget === app.dragging) {
				e.preventDefault();
				return;
			}
			var hoverLoc = parseInt(e.currentTarget.dataset.value, 10);
			if (app.draggingLoc > hoverLoc) {
				// dragging up
				$(e.currentTarget).parent().before($draggingLi);
				app.draggingLoc = parseInt(e.currentTarget.dataset.value, 10) - 0.5;
			} else {
				// dragging down
				$(e.currentTarget).parent().after($draggingLi);
				app.draggingLoc = parseInt(e.currentTarget.dataset.value, 10) + 0.5;
			}
		},
		dragEnterFolder: function (e) {
			if (!app.dragging) return;
			this.dragLeaveFolder();
			if (e.currentTarget === app.draggingFolder) {
				return;
			}
			var format = e.currentTarget.dataset.value;
			if (format === '+' || format === '++' || format === 'all' || format === this.curFolder) {
				return;
			}
			if (parseInt(app.dragging.dataset.value, 10) >= Storage.teams.length && format.slice(-1) !== '/') {
				// dragging a team file, already has a known format
				return;
			}
			app.draggingFolder = e.currentTarget;
			$(app.draggingFolder).addClass('active');
			// amusing note: using .detach() instead of .hide() will make `dragend` not fire
			$(app.dragging).parent().hide();
		},
		dragLeaveFolder: function (e) {
			// sometimes there's a race condition and dragEnter happens before dragLeave
			if (e && e.currentTarget !== app.draggingFolder) return;
			if (!app.dragging || !app.draggingFolder) return;
			$(app.draggingFolder).removeClass('active');
			app.draggingFolder = null;
			$(app.dragging).parent().show();
		},
		defaultDragEnterTeam: function (e) {
			var dataTransfer = e.originalEvent.dataTransfer;
			if (!dataTransfer) return;
			if (dataTransfer.types.indexOf && dataTransfer.types.indexOf('Files') === -1) return;
			if (dataTransfer.types.contains && !dataTransfer.types.contains('Files')) return;
			if (dataTransfer.files[0] && dataTransfer.files[0].name.slice(-4) !== '.txt') return;
			// We're dragging a file! It might be a team!
			if (app.curFolder && app.curFolder.slice(-1) !== '/') {
				this.selectFolder('all');
			}
			this.$('.teamlist').append('<li class="dragging"><div class="team" data-value="' + Storage.teams.length + '"></div></li>');
			app.dragging = this.$('.dragging .team')[0];
			app.draggingRoom = this.id;
			app.draggingLoc = Storage.teams.length;
			app.draggingOffsetX = 180;
			app.draggingOffsetY = 25;
		},
		defaultDropTeam: function (e) {
			if (e.originalEvent.dataTransfer.files && e.originalEvent.dataTransfer.files[0]) {
				var file = e.originalEvent.dataTransfer.files[0];
				var name = file.name;
				if (name.slice(-4) !== '.txt') {
					app.dragging = null;
					this.updateTeamList();
					app.addPopupMessage("Your file is not a valid team. Team files are .txt files.");
					return;
				}
				var reader = new FileReader();
				var self = this;
				reader.onload = function (e) {
					var team;
					try {
						team = Storage.packTeam(Storage.importTeam(e.target.result));
					} catch (err) {
						app.addPopupMessage("Your file is not a valid team.");
						self.updateTeamList();
						return;
					}
					var name = file.name;
					if (name.slice(name.length - 4).toLowerCase() === '.txt') {
						name = name.substr(0, name.length - 4);
					}
					var format = '';
					var bracketIndex = name.indexOf(']');
					var capacity = 6;
					if (bracketIndex >= 0) {
						format = name.substr(1, bracketIndex - 1);
						if (format && format.slice(0, 3) !== 'gen') format = 'gen6' + format;
						if (format && format.endsWith('-box')) {
							format = format.slice(0, -4);
							capacity = 24;
						}
						name = $.trim(name.substr(bracketIndex + 1));
					}
					Storage.teams.push({
						name: name,
						format: format,
						team: team,
						capacity: capacity,
						folder: '',
						iconCache: ''
					});
					self.finishDrop();
				};
				reader.readAsText(file);
			}
			this.finalOffset = [e.originalEvent.pageX - app.draggingOffsetX, e.originalEvent.pageY - app.draggingOffsetY];
		},

		/*********************************************************
		 * Team view
		 *********************************************************/

		updateTeamView: function () {
			this.destroySearch();
			this.curChartName = '';
			this.curChartType = '';

			var buf = '';
			if (this.exportMode) {
				buf = '<div class="pad team-import-toolbar"><button name="back" class="button"><i aria-hidden="true" class="fa fa-chevron-left"></i> List</button> <input class="textbox teamnameedit" type="text" size="30" aria-label="Team name" value="' + BattleLog.escapeHTML(this.curTeam.name) + '" /> <button name="saveImport" class="savebutton button"><i aria-hidden="true" class="fa fa-floppy-o"></i> Save</button>' + this.pasteNamePicker('import') + '</div>';
				buf += '<div class="teamedit"><textarea class="textbox" aria-label="Team import text" rows="17">' + BattleLog.escapeHTML(Storage.exportTeam(this.curSetList, this.curTeam.gen)) + '</textarea></div>';
			} else {
				buf = '<div class="pad team-view"><div class="team-editor-header"><button name="back" class="button"><i class="fa fa-chevron-left"></i> List</button> ';
				buf += '<input class="textbox teamnameedit" type="text" class="teamnameedit" size="30" value="' + BattleLog.escapeHTML(this.curTeam.name) + '" /> ';
				buf += '<button name="import" class="button"><i class="fa fa-upload"></i> Import/Export</button></div> ';
				buf += '<div class="teamchartbox">';
				buf += '<ol class="teamchart">';
				buf += '<li>' + this.clipboardHTML() + '</li>';
				var i = 0;
				if (this.curSetList.length && !this.curSetList[this.curSetList.length - 1].species) {
					this.curSetList.splice(this.curSetList.length - 1, 1);
				}

				var isGenericFormat = function (formatName) {
					if (!formatName) return true;
					if (/^gen\d+$/.test(formatName)) return true;
					return false;
				};
				if (this.loadingTeam) buf += '<div style="message-error">Downloading team from server...</strong><br />';
				buf += '<label name="editMessage" style="display: none">';
				buf += 'Remember to click the upload button below to sync your changes to the server!</label><br />';
				if (exports.BattleFormats) {
					buf += '<li class="format-select">';
					buf += '<label class="label">Format:</label><button class="select formatselect teambuilderformatselect" name="format" value="' + this.curTeam.format + '">' + (isGenericFormat(this.curTeam.format) ? '<em>Select a format</em>' : BattleLog.escapeFormat(this.curTeam.format)) + '</button>';
					var btnClass = 'button validation-primary';
					buf += ' <button name="validate" class="' + btnClass + '"><i class="fa fa-check"></i> Validate team</button></li>';
				}
				if (!this.curSetList.length) {
					buf += '<li><em>you have no pokemon lol</em></li>';
				}
				for (i = 0; i < this.curSetList.length; i++) {
					if (this.curSetList.length < this.curTeam.capacity && this.deletedSet && i === this.deletedSetLoc) {
						buf += '<li><button name="undeleteSet" class="button"><i class="fa fa-undo"></i> Undo Delete</button></li>';
					}
					buf += this.renderSet(this.curSetList[i], i);
				}
				if (this.deletedSet && i === this.deletedSetLoc) {
					buf += '<li><button name="undeleteSet" class="button"><i class="fa fa-undo"></i> Undo Delete</button></li>';
				}
				if (i === 0) {
					buf += '<li><button name="import" class="button big"><i class="fa fa-upload"></i> Import from text or URL</button></li>';
				}
				if (i < this.curTeam.capacity) {
					buf += '<li><button name="addPokemon" class="button big"><i class="fa fa-plus"></i> Add Pok&eacute;mon</button></li>';
				}
				buf += '</ol>';
				var formatInfo = this.formatResources[this.curTeam.format];
				// data's there and loaded
				if (formatInfo && formatInfo !== true) {
					if (formatInfo.resources.length || formatInfo.url) {
						buf += '<div style="padding-left: 5px"><h3 style="font-size: 12px">Teambuilding resources for this tier:</h3></div><ul>';
						for (var i = 0; i < formatInfo.resources.length; i++) {
							var resource = formatInfo.resources[i];
							buf += '<li><p><a href="' + resource.url + '" target="_blank">' + resource.resource_name + '</a></p></li>';
						}
					}
					buf += '</ul>';
					var desc = formatInfo.resources.length ? 'more ' : '';
					buf += '<div style="padding-left: 5px">Find ' + desc + 'helpful resources for this tier on <a href="' + formatInfo.url + '" target="_blank">the Smogon Dex</a>.</div>';
				}
				buf += '<form id="pokepasteForm" style="display:inline" method="post" action="https://pokepast.es/create" target="_blank">';
				buf += '<input type="hidden" name="title" id="pasteTitle">';
				buf += '<input type="hidden" name="paste" id="pasteData">';
				buf += '<input type="hidden" name="author" id="pasteAuthor">';
				buf += '<input type="hidden" name="notes" id="pasteNotes">';
				buf += '<p><button name="psExport" type="submit" class="button exportbutton"> <i class="fa fa-upload"></i> Upload to Showdown database (saves across devices)</button>';
				var privacy = (Storage.prefs('uploadprivacy') || typeof Storage.prefs('uploadprivacy') !== 'boolean') ? 'checked' : '';
				buf += ' <label><small>(Private:</small> <input type="checkbox" name="teamprivacy" ' + privacy + ' /><small>)</small></label>';
				buf += '</p>';
				buf += this.pasteNamePicker('export');
				buf += '<p><button name="pokepasteExport" type="submit" class="button exportbutton"><i class="fa fa-upload"></i> Upload to PokePaste</button></p>';
				if (this.curTeam.format.includes('vgc')) {
					buf += '<p><button name="pokepasteExport" value="openteamsheet" type="submit" class="button exportbutton"><i class="fa fa-upload"></i> Upload to PokePaste (Open Team Sheet)</button></p>';
				}
				buf += '</form></div>';
			}
			this.$el.html('<div class="teamwrapper' + (this.exportMode ? ' team-import-editor' : '') + '">' + buf + '</div>');
			this.$(".teamedit textarea").focus().select();
			if ($(window).width() < 640) this.show();
		},
		renderSet: function (set, i) {
			var species = this.curTeam.dex.species.get(set.species);
			var customFormNames = window.getCustomCosmeticFormes ? window.getCustomCosmeticFormes(species) : [];
			var isLetsGo = this.curTeam.format.includes('letsgo');
			var isBDSP = this.curTeam.format.includes('bdsp');
			var isNatDex = this.curTeam.format.includes('nationaldex') || this.curTeam.format.includes('natdex');
			var buf = '<li value="' + i + '">';
			if (!set.species) {
				if (this.deletedSet) {
					buf += '<div class="setmenu setmenu-left"><button name="undeleteSet" class="button"><i class="fa fa-undo"></i> Undo Delete</button></div>';
				}
				buf += '<div class="setmenu"><button name="importSet"><i class="fa fa-upload"></i>Import</button></div>';
				buf += '<div class="setchart" style="background-image:url(' + Dex.resourcePrefix + 'sprites/gen5/0.png);"><div class="setcol setcol-icon"><div class="setcell-sprite"></div><div class="setcell setcell-pokemon"><label>Pok&eacute;mon</label><input type="text" name="pokemon" class="textbox chartinput" value="" autocomplete="off" /></div></div></div>';
				buf += '</li>';
				return buf;
			}
			buf += '<div class="setmenu"><button name="copySet"><i class="fa fa-files-o"></i>Copy</button> <button name="importSet"><i class="fa fa-upload"></i>Import/Export</button> <button name="moveSet"><i class="fa fa-arrows"></i>Move</button> <button name="deleteSet" class="remove-team-member" aria-label="Remove this Pokémon from the current team; keep saved builds and roster lists" title="Remove this Pokémon from the current team; keep saved builds and roster lists"><i class="fa fa-trash"></i> Remove</button></div>';
			buf += '<div class="setchart-nickname">';
			buf += '<label>Nickname</label><input type="text" name="nickname" class="textbox" value="' + BattleLog.escapeHTML(set.name || '') + '" placeholder="' + BattleLog.escapeHTML(species.baseSpecies) + '" />';
			buf += '</div>';
			buf += '<div class="setchart" style="' + Dex.getTeambuilderSprite(Dex.getAbilityFormPreviewSet(set, this.curTeam.dex), this.curTeam.gen) + ';">';

			// icon
			buf += '<div class="setcol setcol-icon">';
			if (species.baseSpecies === 'Furfrou' || customFormNames.length > 1 || (species.cosmeticFormes && species.cosmeticFormes.some(function (name) { return !DexSearch.isHiddenCosmeticPattern(name); }))) {
				buf += '<div class="setcell-sprite changeform"><i class="fa fa-caret-down"></i></div>';
			} else {
				buf += '<div class="setcell-sprite"></div>';
			}
			buf += '<div class="setcell setcell-pokemon"><label>Pok&eacute;mon</label><input type="text" name="pokemon" class="textbox chartinput" value="' + BattleLog.escapeHTML(set.species) + '" autocomplete="off" /></div></div>';

			// details
			buf += '<div class="setcol setcol-details"><div class="setrow">';
			buf += '<div class="setcell setcell-details"><label>Details</label><button class="textbox setdetails" tabindex="-1" name="details">';

			var GenderChart = {
				'M': 'Male',
				'F': 'Female',
				'N': '&mdash;'
			};
			buf += '<span class="detailcell detailcell-first"><label>Level</label>' + (set.level || 100) + '</span>';
			if (this.curTeam.gen > 1) {
				buf += '<span class="detailcell"><label>Gender</label>' + GenderChart[set.gender || species.gender || 'N'] + '</span>';
				if (isLetsGo) {
					buf += '<span class="detailcell"><label>Happiness</label>' + (typeof set.happiness === 'number' ? set.happiness : 70) + '</span>';
				} else if (this.curTeam.gen < 8 || isNatDex) {
					buf += '<span class="detailcell"><label>Happiness</label>' + (typeof set.happiness === 'number' ? set.happiness : 255) + '</span>';
				}
				buf += '<span class="detailcell"><label>Shiny</label>' + (set.shiny ? 'Yes' : 'No') + '</span>';
				if (!isLetsGo && this.curTeam.gen < 9) {
					if (this.curTeam.gen === 8 && !isNatDex) {
						if (isBDSP && species.baseSpecies === "Unown") {
							buf += '<span class="detailcell"><label>HP Type</label>' + (set.hpType || 'Dark') + '</span>';
						}
						// Hidden Power isn't in normal Gen 8
					} else {
						buf += '<span class="detailcell"><label>HP Type</label>' + (set.hpType || 'Dark') + '</span>';
					}
				}
				if (species.canGigantamax || species.forme === 'Gmax') {
					buf += '<span class="detailcell"><label>Gmax</label>Yes</span>';
					set.gigantamax = true;
				}
				if (this.curTeam.gen === 9) {
					buf += '<span class="detailcell"><label>Tera Type</label>' + (species.forceTeraType || set.teraType || species.types[0]) + '</span>';
				}
			}
			buf += '</button></div></div>';

			// item/type icons
			buf += '<div class="setrow setrow-icons">';
			buf += '<div class="setcell">';
			var itemicon = '<span class="itemicon"></span>';
			if (set.item) {
				var item = this.curTeam.dex.items.get(set.item);
				itemicon = '<span class="itemicon" style="' + Dex.getItemIcon(item) + '"></span>';
			}
			buf += itemicon;
			buf += '</div>';
			buf += '<div class="setcell setcell-typeicons">';
			var types = Dex.getAbilityFormPreview(set, this.curTeam.dex).species.types;
			if (types) {
				for (var i = 0; i < types.length; i++) buf += Dex.getTypeIcon(types[i]);
			}
			buf += '</div></div>';

			buf += '<div class="setrow">';
			// if (this.curTeam.gen > 1 && !isLetsGo) buf += '<div class="setcell setcell-item"><label>Item</label><input type="text" name="item" class="textbox chartinput" value="' + BattleLog.escapeHTML(set.item) + '" /></div>';
			if (this.curTeam.gen > 1) buf += '<div class="setcell setcell-item"><label>Item</label><input type="text" name="item" class="textbox chartinput" value="' + BattleLog.escapeHTML(set.item) + '" autocomplete="off" /></div>';
			if (this.curTeam.gen > 2 && !isLetsGo) buf += '<div class="setcell setcell-ability"><label>Ability</label><input type="text" name="ability" class="textbox chartinput" value="' + BattleLog.escapeHTML(set.ability) + '" autocomplete="off" />' + '<!-- SET PASSIVES -->' + renderStarterPassives(this.curTeam.dex.species.get(set.species)) + '<!-- END SET PASSIVES --></div>';
			buf += '</div></div>';

			// moves
			if (!set.moves) set.moves = [];
			buf += '<div class="setcol setcol-moves">';
			for (var slot = 0; slot < 4; slot++) {
				var move = set.moves[slot] || '';
				var hint = Dex.getMegaMoveHint(move, set, this.curTeam.dex);
				buf += '<div class="setcell">' + (slot ? '' : '<label>Moves</label>') +
					'<input type="text" name="move' + (slot + 1) + '" class="textbox chartinput" value="' +
					BattleLog.escapeHTML(move) + '" autocomplete="off" /><small class="mega-move-hint">' +
					BattleLog.escapeHTML(hint) + '</small></div>';
			}
			buf += '</div>';

			// stats
			buf += '<div class="setcol setcol-stats"><div class="setrow"><label>Stats</label><button class="textbox setstats" name="stats">';
			buf += '<span class="statrow statrow-head"><label></label> <span class="statgraph"></span> <em>' + (!isLetsGo ? 'EV' : 'AV') + '</em></span>';
			var stats = {};
			var defaultEV = (this.curTeam.gen > 2 ? 0 : 252);
			for (var j in BattleStatNames) {
				if (j === 'spd' && this.curTeam.gen === 1) continue;
				stats[j] = this.getStat(j, set);
				var ev = (set.evs[j] === undefined ? defaultEV : set.evs[j]);
				var evBuf = '<em>' + (ev === defaultEV ? '' : ev) + '</em>';
				if (BattleNatures[set.nature] && BattleNatures[set.nature].plus === j) {
					evBuf += '<small>+</small>';
				} else if (BattleNatures[set.nature] && BattleNatures[set.nature].minus === j) {
					evBuf += '<small>&minus;</small>';
				}
				var width = stats[j] * 75 / 504;
				if (j == 'hp') width = stats[j] * 75 / 704;
				if (width > 75) width = 75;
				var color = Math.floor(stats[j] * 180 / 714);
				if (color > 360) color = 360;
				var statName = this.curTeam.gen === 1 && j === 'spa' ? 'Spc' : BattleStatNames[j];
				buf += '<span class="statrow"><label>' + statName + '</label> <span class="statgraph"><span style="width:' + width + 'px;background:hsl(' + color + ',40%,75%);"></span></span> ' + evBuf + '</span>';
			}
			buf += '</button></div></div>';

			var effects = this.renderMegaMoveEffect(set);
			var moveGroup = Dex.getStanceMoveRoute(set.species, set.ability) ? 'ability move' : 'Mega moves';
			buf += '</div><details class="mega-move-details"' + (effects ? '' : ' hidden') +
				'><summary><span class="mega-show">Show ' + moveGroup + '</span><span class="mega-hide">Hide ' + moveGroup + '</span></summary>' +
				'<div class="mega-move-effect">' + effects + '</div></details></li>';
			return buf;
		},

		renderMegaMoveEffect: function (set) {
			var dex = this.curTeam.dex;
			var options = Dex.getStoneMoveOptions(set, dex);
			if (options.length) {
				var selected = this.currentFormPreview && this.currentFormPreview(set);
				if (selected && Dex.getStoneMoveOptions({species: selected.name}, dex).length) {
					options = Dex.getStoneMoveOptions({species: selected.name}, dex);
				}
			} else {
				(set.moves || []).forEach(function (name) {
					var preview = Dex.getMegaMovePreview(name, set, dex);
					if (preview) options.push({base: dex.moves.get(name).name, label: preview.label, move: preview.move, ability: preview.ability});
				});
			}
			return Dex.getMegaMoveDetailGroups(options, dex).map(function (group) {
				var routes = group.routes.map(function (route) {
					var adaptive = route.adaptive ? ' · <abbr title="' + BattleLog.escapeHTML(route.adaptive) + '">Adaptive</abbr>' : '';
					return '<div class="mega-detail-route"><strong>' + BattleLog.escapeHTML(route.label) +
						'</strong><span>' + BattleLog.escapeHTML(route.stats) + adaptive + '</span>' +
						(route.ability ? '<span>Mega ability: ' + BattleLog.escapeHTML(route.ability) + '</span>' : '') +
						'<p>' + BattleLog.escapeHTML(route.effect) + '</p></div>';
				}).join('');
				return '<div class="mega-route-group"><strong>' + BattleLog.escapeHTML(group.base + (group.power ? ' · ' + group.power : '')) + '</strong><div class="mega-route-options">' + routes + '</div></div>';
			}).join('');
		},

		saveImport: function () {
			var text = this.$('.teamedit textarea').val();
			var url = this.importableUrl(text);
			var targetTeam = this.curTeam, profileId = this.$('.paste-name-profile').val();
			var room = this;
			function finishImport(paste) {
				var sets = Storage.importTeam(paste);
				Storage.activeSetList = room.curSetList = room.withProfileNames(sets, profileId);
				room.back();
				if (profileId) {
					var data = room.toolsData();
					data.selectedNickname = profileId;
					room.saveToolsData(data);
					room.update();
				} else {
					room.saveTeamToolBindings();
				}
			}

			if (url) {
				this.$('.team-import-editor textarea, .team-import-editor .savebutton').prop('disabled', true);
				var self = this;
				$.ajax({
					type: 'GET',
					url: url,
					success: function (data) {
						if (self.curTeam !== targetTeam || !self.exportMode) return;
						if (/^https?:\/\/pokepast\.es\/.*\/json\s*$/.test(url)) {

							var notes = (data.notes || '').split('\n');
							if (notes[0].startsWith('Format: ')) {
								var formatid = toID(notes[0].slice(8));
								var format = window.BattleFormats && window.BattleFormats[formatid];
								if (format) self.changeFormat(format.id);
								notes.shift();
							}
							var teamNotes = notes.join('\n'); // Not implemented yet

							var title = data.title;
							if (title && !title.startsWith('Untitled')) {
								title = title.replace(/[\|\\\/]/g, '');
								self.$('.teamnameedit').val(title).change();
							}

							finishImport(data.paste);
						} else {
							finishImport(data);
						}
					},
					error: function () {
						app.addPopupMessage("Could not fetch a team from this URL. Make sure you copied the full link, or paste the team in by hand.");
						self.$('.team-import-editor textarea, .team-import-editor .savebutton').prop('disabled', false);
					}
				});
			} else {
				finishImport(text);
			}
		},
		importableUrl: function (value) {
			var match = value.match(/^https?:\/\/(pokepast\.es|gist\.github(?:usercontent)?\.com)\/(.*)\s*$/);
			if (!match) return;

			var host = match[1];
			var path = match[2];

			switch (host) {
			case 'pokepast.es':
				return 'https://pokepast.es/' + path.replace(/\/.*/, '') + '/json';
			default: // gist
				var split = path.split('/');
				return split.length < 2 ? undefined : 'https://gist.githubusercontent.com/' + split[0] + '/' + split[1] + '/raw';
			}
		},
		addPokemon: function () {
			if (!this.curTeam) return;
			var team = this.curSetList;
			if (!team.length || team[team.length - 1].species) {
				var newPokemon = {
					name: '',
					species: '',
					item: '',
					nature: '',
					evs: {},
					ivs: {},
					moves: []
				};
				team.push(newPokemon);
			}
			this.curSet = team[team.length - 1];
			this.curSetLoc = team.length - 1;
			this.curChartName = '';
			this.update();
			this.$('input[name=pokemon]').select();
			var formatid = this.curTeam.format;
			if (formatid.includes('monotype') || formatid.includes('monothreat')) {
				var typeTable = [];
				var dex = this.curTeam.dex;
				if (formatid.includes('monothreat')) {
					typeTable = [dex.types.get(formatid.slice(14)).name || 'Normal'];
				}
				for (var i = 0; i < this.curSetList.length; i++) {
					var set = this.curSetList[i];
					var species = dex.species.get(set.species);
					if (species.isMega) {
						species = dex.species.get(species.baseSpecies);
					}
					if (!species.exists) continue;
					if (!formatid.includes('monothreat')) {
						if (i === 0) {
							typeTable = species.types;
						} else {
							typeTable = typeTable.filter(function (type) {
								return species.types.includes(type);
							});
							if (!typeTable.length) break;
						}
					}
					if (this.curTeam.gen >= 6) {
						var item = dex.items.get(set.item);
						if (item.megaStone && species.baseSpecies === item.megaEvolves) {
							species = dex.species.get(item.megaStone);
							typeTable = typeTable.filter(function (type) {
								return species.types.includes(type);
							});
							if (!typeTable.length) break;
						}
					}
				}
				if (typeTable.length === 1) {
					this.search.engine.addFilter(['type', typeTable[0]]);
					this.search.filters = this.search.engine.filters;
					this.search.find('');
				}
			}
		},
		pastePokemon: function (i, btn) {
			if (!this.curTeam) return;
			var team = this.curSetList;
			if (team.length >= this.curTeam.capacity) return;
			if (!this.clipboardCount()) return;

			if (team.push($.extend(true, {}, this.clipboard[0])) >= 6) {
				$(btn).css('display', 'none');
			}
			this.update();
			this.save();
		},
		saveFlag: false,
		save: function () {
			this.saveFlag = true;
			if (this.curTeam) {
				Storage.saveTeam(this.curTeam);
			} else {
				Storage.saveTeams();
			}
		},
		openTeamClinic: function () {
			window.openRulesEncyclopedia(Storage.exportTeam(this.curSetList, this.curTeam.gen), this.curTeam.format);
		},
		validate: function () {
			if (this.curTeam.teamid && !this.curTeam.loaded) {
				return app.loadTeam(this.curTeam, this.validate.bind(this));
			}
			var format = this.curTeam.format || 'gen7anythinggoes';

			if (!this.curSetList.length) {
				app.addPopupMessage("You need at least one Pokémon to validate.");
				return;
			}

			if (window.BattleFormats && BattleFormats[format] && BattleFormats[format].battleFormat) {
				format = BattleFormats[format].battleFormat;
			}
			app.sendTeam(this.curTeam, function () {
				app.send('/vtm ' + format);
			});
		},
		teamNameChange: function (e) {
			var name = ($.trim(e.currentTarget.value) || 'Untitled ' + (this.curTeamLoc + 1));
			if (name.indexOf('/') >= 0 || name.indexOf('\\') >= 0) {
				app.addPopupMessage("Names can't contain slashes, since they're used as a folder separator.");
				name = name.replace(/[\\\/]/g, '');
			}
			if (name.indexOf('|') >= 0) {
				app.addPopupMessage("Names can't contain the character |, since they're used for storing teams.");
				name = name.replace(/\|/g, '');
			}
			if (name.indexOf('[') >= 0 || name.indexOf(']') >= 0) {
				app.addPopupMessage("Names can't contain the characters [ or ], since they're used for storing team IDs.");
				name = name.replace(/\[/g, '');
				name = name.replace(/\]/g, '');
			}
			this.curTeam.name = name;
			e.currentTarget.value = name;
			this.save();
		},
		format: function (format, button) {
			if (!window.BattleFormats) {
				return;
			}
			var self = this;
			app.addPopup(FormatPopup, {format: format, sourceEl: button, selectType: 'teambuilder', onselect: function (newFormat) {
				self.changeFormat(newFormat);
			}});
		},
		changeFormat: function (format) {
			if (this.curTeam.format === format) return;
			this.curTeam.format = format;
			this.curTeam.gen = this.getGen(this.curTeam.format);
			this.curTeam.dex = Dex.forGen(this.curTeam.gen);
			if (this.curTeam.format.includes('letsgo')) {
				this.curTeam.dex = Dex.mod('gen7letsgo');
			}
			if (this.curTeam.format.includes('bdsp')) {
				this.curTeam.dex = Dex.mod('gen8bdsp');
			}
			this.save();
			if (this.curTeam.gen === 5 && !Dex.loadedSpriteData['bw']) Dex.loadSpriteData('bw');
			this.update();
		},
		nicknameChange: function (e) {
			var i = +$(e.currentTarget).closest('li').attr('value');
			var set = this.curSetList[i];
			var name = $.trim(e.currentTarget.value).replace(/\|/g, '');
			e.currentTarget.value = set.name = name;
			this.save();
		},

		// clipboard
		clipboard: [],
		clipboardCount: function () {
			return this.clipboard.length;
		},
		clipboardVisible: function () {
			return !!this.clipboardCount();
		},
		clipboardHTML: function () {
			var buf = '';
			buf += '<div class="teambuilder-clipboard-container" style="display: ' + (this.clipboardVisible() ? 'block' : 'none') + ';">';
			buf += '<div class="teambuilder-clipboard-title">Clipboard:</div>';
			buf += '<div class="teambuilder-clipboard-data" tabindex="-1">' + this.clipboardInnerHTML() + '</div>';
			buf += '<div class="teambuilder-clipboard-buttons">';
			if (this.curTeam && this.curSetList.length < this.curTeam.capacity) {
				buf += '<button name="pastePokemon" class="teambuilder-clipboard-button-left button"><i class="fa fa-clipboard"></i> Paste!</button>';
			}
			buf += '<button name="clipboardRemoveAll" class="teambuilder-clipboard-button-right button"><i class="fa fa-trash"></i> Clear clipboard</button>';
			buf += '</div>';
			buf += '</div>';

			return buf;
		},
		clipboardInnerHTMLCache: '',
		clipboardInnerHTML: function () {
			if (this.clipboardInnerHTMLCache) {
				return this.clipboardInnerHTMLCache;
			}

			var buf = '';
			for (var i = 0; i < this.clipboardCount(); i++) {
				var res = this.clipboard[i];
				var species = Dex.species.get(res.species);

				buf += '<div class="result" data-id="' + i + '">';
				buf += '<div class="section"><span class="icon" style="' + Dex.getPokemonIcon(species.name) + '"></span>';
				buf += '<span class="species">' + (species.name === species.baseSpecies ? BattleLog.escapeHTML(species.name) : (BattleLog.escapeHTML(species.baseSpecies) + '-<small>' + BattleLog.escapeHTML(species.name.substr(species.baseSpecies.length + 1)) + '</small>')) + '</span></div>';
				buf += '<div class="section"><span class="ability-item">' + (BattleLog.escapeHTML(res.ability) || '<i>No ability</i>') + '<br />' + (BattleLog.escapeHTML(res.item) || '<i>No item</i>') + '</span></div>';
				buf += '<div class="section no-border">';
				for (var j = 0; j < 4; j++) {
					if (!(j & 1)) {
						buf += '<span class="moves">';
					}
					buf += (BattleLog.escapeHTML(res.moves[j]) || '<i>No move</i>') + (!(j & 1) ? '<br />' : '');
					if (j & 1) {
						buf += '</span>';
					}
				}
				buf += '</div>';
				buf += '</div>';
			}

			this.clipboardInnerHTMLCache = buf;
			return buf;
		},
		clipboardUpdate: function () {
			this.clipboardInnerHTMLCache = '';
			$('.teambuilder-clipboard-data').html(this.clipboardInnerHTML());
		},
		clipboardExpanded: false,
		clipboardExpand: function () {
			var $clipboard = $('.teambuilder-clipboard-data');
			$clipboard.animate({height: this.clipboardCount() * 34}, 500, function () {
				setTimeout(function () { $clipboard.focus(); }, 100);
			});

			setTimeout(function () {
				this.clipboardExpanded = true;
			}.bind(this), 10);
		},
		clipboardShrink: function () {
			var $clipboard = $('.teambuilder-clipboard-data');
			$clipboard.animate({height: 32}, 500);

			setTimeout(function () {
				this.clipboardExpanded = false;
			}.bind(this), 10);
		},
		clipboardResultSelect: function (e) {
			if (!this.clipboardExpanded) return;

			e.preventDefault();
			e.stopPropagation();
			var target = +($(e.target).closest('.result').data('id'));
			if (target === -1) {
				this.clipboardShrink();
				this.clipboardRemoveAll();
				return;
			}

			this.clipboard.unshift(this.clipboard.splice(target, 1)[0]);
			this.clipboardUpdate();
			this.clipboardShrink();
		},
		clipboardAdd: function (set) {
			if (this.clipboard.unshift(set) > 6) {
				// we don't want the clipboard so big that it lags the teambuilder
				this.clipboard.pop();
			}
			this.clipboardUpdate();

			if (this.clipboardCount() === 1) {
				var $clipboard = $('.teambuilder-clipboard-container').css('opacity', 0);
				$clipboard.slideDown(250, function () {
					$clipboard.animate({opacity: 1}, 250);
				});
			}
		},
		clipboardRemoveAll: function () {
			this.clipboard = [];

			var self = this;
			var $clipboard = $('.teambuilder-clipboard-container');
			$clipboard.animate({opacity: 0}, 250, function () {
				$clipboard.slideUp(250, function () {
					self.clipboardUpdate();
				});
			});
		},

		// copy/import/export/move/delete
		copySet: function (i, button) {
			i = +($(button).closest('li').attr('value'));
			this.clipboardAdd($.extend(true, {}, this.curSetList[i]));
			button.blur();
		},
		wasViewingPokemon: false,
		importSet: function (i, button) {
			i = +($(button).closest('li').attr('value'));

			this.wasViewingPokemon = true;
			if (!this.curSet) {
				this.wasViewingPokemon = false;
				this.selectPokemon(i);
			}

			this.$('li').find('input, button').prop('disabled', true);
			this.$chart.hide();
			this.$('.teambuilder-pokemon-import')
				.show()
				.find('textarea')
				.val(Storage.exportTeam([this.curSet], this.curTeam.gen).trim())
				.focus()
				.select();

			this.getSmogonSets();
		},
		getSmogonSets: function () {
			this.$('.teambuilder-pokemon-import .teambuilder-import-smogon-sets').empty();

			var format = this.curTeam.format;
			// If we don't have a specific format, don't try and guess which sets to use.
			if (format.match(/gen\d$/)) return;

			var self = this;
			this.smogonSets = this.smogonSets || {};
			if (this.smogonSets[format] !== undefined) {
				this.importSetButtons();
				return;
			}
			// We fetch this as 'text' and JSON.parse it ourserves in order to have consistent behavior
			// between the localdev CORS helper and the real jQuery.get function, which would already parse
			// this into an object based on the content-type header.
			$.get('https://' + Config.routes.client + '/data/sets/' + format + '.json', {}, function (data) {
				try {
					self.smogonSets[format] = JSON.parse(data);
				} catch (e) {
					// An error occured. Mark this as false, so that we don't try to reimport sets for this format
					// in the future.
					self.smogonSets[format] = false;
				}
				self.importSetButtons();
			}, 'text');
		},
		importSetButtons: function () {
			var formatSets = this.smogonSets[this.curTeam.format];
			var species = this.curSet.species;

			var $setDiv = this.$('.teambuilder-pokemon-import .teambuilder-import-smogon-sets');
			$setDiv.empty();

			if (!formatSets) return;

			var sets = $.extend({}, formatSets['dex'][species], (formatSets['stats'] || {})[species]);

			$setDiv.text('Sample sets: ');
			for (var set in sets) {
				$setDiv.append('<button name="importSmogonSet" class="button">' + BattleLog.escapeHTML(set) + '</button>');
			}
			$setDiv.append(' <small>(<a target="_blank" href="' + this.smogdexLink(species) + '">Smogon&nbsp;analysis</a>)</small>');
		},
		importSmogonSet: function (i, button) {
			var formatSets = this.smogonSets[this.curTeam.format];
			var species = this.curSet.species;

			var setName = this.$(button).text();
			var smogonSet = formatSets['dex'][species][setName] || formatSets['stats'][species][setName];
			var curSet = $.extend({}, this.curSet, smogonSet);

			var text = Storage.exportTeam([curSet], this.curTeam.gen);
			this.$('.teambuilder-pokemon-import .pokemonedit').val(text);
		},
		closePokemonImport: function (force) {
			if (!this.wasViewingPokemon) return this.back();

			var $li = this.$('li');
			var i = +($li.attr('value'));
			this.$('.teambuilder-pokemon-import').hide();
			this.$chart.show();

			if (force === true) return this.selectPokemon(i);
			$li.find('input, button').prop('disabled', false);
		},
		savePokemonImport: function (i) {
			i = +(this.$('li').attr('value'));
			var curSet = Storage.importTeam(this.$('.pokemonedit').val())[0];
			if (curSet) {
				this.curSet = curSet;
				this.curSetList[i] = curSet;
			}
			this.closePokemonImport(true);
		},
		moveSet: function (i, button) {
			i = +($(button).closest('li').attr('value'));
			app.addPopup(MoveSetPopup, {
				i: i,
				team: this.curSetList
			});
		},
		deleteSet: function (i, button) {
			var row = $(button).closest('li[value]');
			if (!row.length || !this.el.contains(button)) return;
			i = Number(row.attr('value'));
			if (!Number.isInteger(i) || i < 0 || !this.curSetList[i]) return;
			var scroll = this.$el.scrollTop(), selected = this.curSet;
			var previous = {index: this.curSetLoc, deleted: this.deletedSet, location: this.deletedSetLoc, packed: this.curTeam.team};
			if (this.cancelSetProfile) this.cancelSetProfile();
			this.deletedSetLoc = i;
			this.deletedSet = this.curSetList.splice(i, 1)[0];
			this.selectionUndo = null;
			if (selected) {
				this.curSetLoc = selected === this.deletedSet ? Math.min(i, this.curSetList.length - 1) : this.curSetList.indexOf(selected);
				this.curSet = this.curSetList[this.curSetLoc] || null;
				this.curChartName = '';
			}
			this.curTeam.team = Storage.packTeam(this.curSetList);
			this.curTeam.iconCache = '';
			try {
				this.save();
				if (Storage.cantSave) throw new Error('Storage unavailable');
			} catch (error) {
				this.curSetList.splice(i, 0, this.deletedSet);
				this.curSet = selected; this.curSetLoc = previous.index;
				this.deletedSet = previous.deleted; this.deletedSetLoc = previous.location;
				this.curTeam.team = previous.packed;
				this.update();
				this.$el.prepend('<p class="set-removal-status" role="alert">Could not save the removal. Your team is unchanged. Allow site storage or free up space and try again.</p>');
				this.$el.scrollTop(scroll);
				return;
			}
			this.update();
			var next = this.$('[name=deleteSet]').eq(Math.min(i, this.$('[name=deleteSet]').length - 1))[0] || this.$('[name=undeleteSet]')[0];
			if (next) next.focus({preventScroll: true});
			this.$el.scrollTop(scroll);
		},
		undeleteSet: function () {
			if (!this.deletedSet) return;
			var restored = this.deletedSet, loc = this.deletedSetLoc;
			var previous = {set: this.curSet, index: this.curSetLoc, packed: this.curTeam.team, icon: this.curTeam.iconCache};
			var scroll = this.$el.scrollTop();
			this.curSetList.splice(loc, 0, restored);
			this.curTeam.team = Storage.packTeam(this.curSetList);
			this.curTeam.iconCache = '';
			try {
				this.save();
				if (Storage.cantSave) throw new Error('Storage unavailable');
			} catch (error) {
				this.curSetList.splice(loc, 1);
				this.curSet = previous.set;
				this.curSetLoc = previous.index;
				this.curTeam.team = previous.packed;
				this.curTeam.iconCache = previous.icon;
				this.update();
				this.$el.prepend('<p class="set-removal-status" role="alert">Could not save Undo. Your team is unchanged. Allow site storage or free up space, then try Undo again.</p>');
				this.$el.scrollTop(scroll);
				return;
			}
			this.deletedSet = null;
			this.deletedSetLoc = -1;
			if (previous.set) {
				this.curSetLoc = loc;
				this.curSet = restored;
				this.curChartName = '';
			}
			this.update();
			if (this.curSet && this.curChartName) this.updateChart();
			this.$el.scrollTop(scroll);
		},

		/*********************************************************
		 * Set view
		 *********************************************************/

		showRosterProfiles: function () {
			this.destroySearch();
			this.profilesView = true;
			this.rosterImportPreview = null;
			this.$el.html('<div class="pad roster-page"><button class="button" name="back">Back to Teambuilder</button><h2>Pokémon lists</h2><p>Save Pokémon lists and use them to filter team selections. Saved in this browser.</p>' + this.renderRosterProfiles() +
				'<h3>Import a list</h3><p>One Pokémon name per line. A # header may name the profile. Base species include their Mega and Gmax forms; remove any entry afterward.</p>' +
				'<label>New profile name <input class="textbox roster-import-name" placeholder="Leave blank to use the # header" maxlength="80" /></label><p><textarea class="textbox roster-import-text" rows="7" style="width:100%;box-sizing:border-box" aria-label="Pokémon list" placeholder="# My locks&#10;Charizard&#10;Venusaur"></textarea></p>' +
				'<p><button class="button" name="previewRosterImport" value="new">Create list</button> <button class="button" name="previewRosterImport" value="add">Add to selected list</button> <button class="button" name="previewRosterImport" value="replace">Replace selected list</button></p><div class="roster-import-preview" aria-live="polite"></div></div>');
		},
		rosterExpandedSpecies: function (id) {
			if (Dex.isSpeciesHidden(id)) return [];
			var result = [id];
			for (var key in window.BattlePokedex) {
				var species = Dex.species.get(key);
				if (Dex.isSpeciesHidden(species.id)) continue;
				// The legacy Dex flag omits custom Mega suffixes such as Mega-X-Alt.
				if (!species.exists || (!species.isMega && !/^Mega(?:-|$)/.test(species.forme) && species.forme !== 'Gmax')) continue;
				var source = species.battleOnly || species.changesFrom || species.baseSpecies;
				if ((Array.isArray(source) ? source : [source]).some(function (name) { return toID(name) === id; })) result.push(species.id);
			}
			return result.filter(function (value, index) { return result.indexOf(value) === index; });
		},
		rosterBranchSpecies: function (id) {
			var dex = Dex, species = dex.species.get(id), seen = {};
			while (species.battleOnly || species.isMega || /^Mega(?:-|$)/.test(species.forme) || species.forme === 'Gmax' || species.requiredItems.length) {
				if (seen[species.id]) break;
				seen[species.id] = true;
				var source = species.battleOnly || species.changesFrom || species.baseSpecies;
				if (Array.isArray(source)) break;
				species = dex.species.get(source);
			}
			var result = [species.id], changed = true;
			var coreForms = dex.items.get('Anomaly Core').megaStone;
			if (coreForms && typeof coreForms === 'object' && coreForms[species.name]) result.push(toID(coreForms[species.name]));
			while (changed) {
				changed = false;
				for (var key in window.BattlePokedex) {
					var form = dex.species.get(key);
					if (result.indexOf(form.id) >= 0) continue;
					if (!form.battleOnly && !form.isMega && !/^Mega(?:-|$)/.test(form.forme) && form.forme !== 'Gmax' && !form.requiredItems.length) continue;
					var parent = form.battleOnly || form.changesFrom;
					if (!parent && (form.isMega || /^Mega(?:-|$)/.test(form.forme) || form.forme === 'Gmax')) parent = form.baseSpecies;
					if (parent && (Array.isArray(parent) ? parent : [parent]).some(function (name) { return result.indexOf(toID(name)) >= 0; })) {
						result.push(form.id); changed = true;
					}
				}
			}
			return result;
		},
		parseRosterImport: function (text) {
			var result = {name: '', species: [], unknown: []};
			var self = this;
			text.split(/\r?\n/).forEach(function (line) {
				line = line.trim();
				if (!line) return;
				if (line.charAt(0) === '#') { if (!result.name) result.name = line.slice(1).trim().slice(0, 80); return; }
				var id = self.rosterSpeciesID(line);
				if (!id) { if (result.unknown.indexOf(line) < 0) result.unknown.push(line); return; }
				self.rosterExpandedSpecies(id).forEach(function (entry) { if (result.species.indexOf(entry) < 0) result.species.push(entry); });
			});
			return result;
		},
		previewRosterImport: function (mode) {
			var data = this.rosterData();
			var profile = data.profiles.find(function (p) { return p.id === data.selected; });
			var parsed = this.parseRosterImport(this.$('.roster-import-text').val() || '');
			parsed.name = (this.$('.roster-import-name').val() || parsed.name).trim().slice(0, 80);
			this.rosterImportPreview = null;
			var html = parsed.unknown.length ? '<p>Unknown names: ' + BattleLog.escapeHTML(parsed.unknown.join(', ')) + '. Correct these before importing.</p>' : '';
			if (!parsed.species.length) html += '<p>No Pokémon found.</p>';
			if (mode !== 'new' && !profile) html += '<p>Select a profile first.</p>';
			if (mode === 'new' && !parsed.name) html += '<p>Enter a new profile name or add a # header.</p>';
			if (!html) {
				this.rosterImportPreview = {mode: mode, target: data.selected, parsed: parsed};
				html = '<p>' + (mode === 'replace' ? 'Replace all ' + profile.species.length + ' entries in ' : mode === 'add' ? 'Add to ' : 'Create ') + BattleLog.escapeHTML(mode === 'new' ? parsed.name : profile.name) + ': ' + parsed.species.length + ' entries (including Megas).</p><p>' + parsed.species.map(function (id) { return BattleLog.escapeHTML(Dex.species.get(id).name); }).join(', ') + '</p><button class="button" name="confirmRosterImport">Confirm ' + mode + '</button> <button class="button" name="cancelRosterImport">Cancel</button>';
			}
			this.$('.roster-import-preview').html(html);
		},
		cancelRosterImport: function () {
			this.rosterImportPreview = null;
			this.$('.roster-import-preview').empty();
		},
		confirmRosterImport: function () {
			var preview = this.rosterImportPreview;
			if (!preview) return;
			var data = this.rosterData();
			var profile = data.profiles.find(function (p) { return p.id === preview.target; });
			if (preview.mode === 'new') {
				profile = {id: Date.now().toString(36) + Math.random().toString(36).slice(2), name: preview.parsed.name, species: []};
				data.profiles.push(profile);
			} else if (!profile || data.selected !== preview.target) { return this.cancelRosterImport(); }
			if (preview.mode === 'replace') profile.species = [];
			preview.parsed.species.forEach(function (id) { if (profile.species.indexOf(id) < 0) profile.species.push(id); });
			data.selected = profile.id;
			this.saveRosterProfiles(data);
			this.$('.roster-import-preview').text('Imported ' + profile.species.length + ' entries into ' + profile.name + '.');
		},
		rosterData: function () {
			var data = Storage.prefs('rosterprofiles');
			if (!data || !Array.isArray(data.profiles)) return {profiles: [], selected: '', enabled: false};
			return data;
		},
		rosterSpeciesID: function (name) {
			var species = Dex.species.get(name);
			if (!species.exists || Dex.isSpeciesHidden(species.id)) return '';
			var base = Dex.species.get(species.baseSpecies);
			// Only explicitly cosmetic forms share an entry. Regional and other true forms stay distinct.
			if (base.cosmeticFormes && base.cosmeticFormes.indexOf(species.name) >= 0) return base.id;
			return species.id;
		},
		rosterQuickChange: function (event) {
			var data = this.rosterData();
			data.selected = event.currentTarget.value;
			data.enabled = !!data.selected;
			this.saveRosterProfiles(data);
		},
		pokemonPickerOptions: function () {
			var saved = Storage.prefs('pokemonpickerview') || {};
			return {hideMegas: !!saved.hideMegas, hideGimmicks: !!saved.hideGimmicks, customOnly: !!saved.customOnly,
				group: ['pulse', 'rift', 'regional'].indexOf(saved.group) >= 0 ? saved.group : 'all'};
		},
		renderPokemonPickerFilters: function () {
			var options = this.pokemonPickerOptions();
			var html = '<div class="pokemon-picker-filters"' + (this.curChartType === 'pokemon' ? '' : ' hidden') + '><details class="picker-filter-panel"' + (this.pickerFiltersOpen ? ' open' : '') + '><summary>Filters <span class="picker-filter-status" role="status" aria-live="polite" aria-atomic="true"></span></summary><div class="picker-filter-options">';
			[['hideMegas', 'Hide Megas'], ['hideGimmicks', 'Hide Gimmick Forms'], ['customOnly', 'Custom-only']].forEach(function (option) {
				html += '<label><input type="checkbox" class="pokemon-picker-option" data-option="' + option[0] + '"' + (options[option[0]] ? ' checked' : '') + ' /> ' + option[1] + '</label>';
			});
			html += '<label>Form group <select class="pokemon-picker-option" data-option="group">';
			[['all', 'All forms'], ['pulse', 'Pulse'], ['rift', 'Rift'], ['regional', 'Regional (incl. Aevian)']].forEach(function (option) {
				html += '<option value="' + option[0] + '"' + (options.group === option[0] ? ' selected' : '') + '>' + option[1] + '</option>';
			});
			return html + '</select></label><button type="button" class="button small" name="resetPokemonPickerFilters" title="Reset view filters; keep your search and roster profile">Reset filters</button></div>' +
				'<details class="picker-filter-help"><summary>What counts as a gimmick form?</summary><p>Megas, Primal, Gmax, Anomaly Core transformations, and forms marked battle-only. Ordinary regional and cosmetic forms stay visible. These controls only filter this list; they do not change legality or your team. Custom-only uses the same catalog as -custom. Preferences are saved in this browser.</p></details>' +
				'</details></div>';
		},
		pokemonPickerChange: function (event) {
			var input = event.currentTarget;
			var options = this.pokemonPickerOptions();
			var key = input.getAttribute('data-option');
			if (key === 'group') options.group = input.value;
			else options[key] = input.checked;
			Storage.prefs('pokemonpickerview', options);
			this.refreshPokemonPicker();
		},
		resetPokemonPickerFilters: function () {
			Storage.prefs('pokemonpickerview', {});
			this.$('.pokemon-picker-option[type=checkbox]').prop('checked', false);
			this.$('.pokemon-picker-option[data-option=group]').val('all');
			this.refreshPokemonPicker();
		},
		refreshPokemonPicker: function () {
			if (!this.search) return;
			this.search.engine.pickerOptions = this.pokemonPickerOptions();
			this.search.engine.results = null;
			this.search.find(this.search.q || '');
		},
		updatePokemonPickerStatus: function (rows) {
			var options = this.pokemonPickerOptions(), active = [];
			if (options.hideMegas) active.push('Megas hidden');
			if (options.hideGimmicks) active.push('Gimmick forms hidden');
			if (options.customOnly || this.search.q === '-custom') active.push('Custom-only');
			if (options.group !== 'all') active.push(options.group === 'regional' ? 'Regional' : options.group === 'pulse' ? 'Pulse' : 'Rift');
			var count = rows.filter(function (row) { return row[0] === 'pokemon'; }).length;
			this.$('.picker-filter-status').text(count + ' Pokémon' + (active.length ? ' · ' + active.join(' · ') : ''));
			return count;
		},
		renderRosterProfiles: function () {
			var data = this.rosterData();
			var profile = data.profiles.find(function (p) { return p.id === data.selected; });
			if (!this.profilesView) {
				return '<div class="roster-profiles"><label>Pokémon: <select class="roster-quick-select"><option value="">All Pokémon</option>' + data.profiles.map(function (p) {
					return '<option value="' + BattleLog.escapeHTML(p.id) + '"' + (data.enabled && p.id === data.selected ? ' selected' : '') + '>' + BattleLog.escapeHTML(p.name) + '</option>';
				}).join('') + '</select></label> <button class="button small" name="showRosterProfiles">Pokémon lists</button></div>';
			}
			var escape = BattleLog.escapeHTML;
			var html = '<div class="roster-profiles library-list-profile"><section class="library-step"><h4><span class="library-step-number">1</span> Choose a list</h4><div class="library-profile-picker"><label>Pokémon list<select class="roster-profile-select"><option value="">Choose a list…</option>';
			data.profiles.forEach(function (p) {html += '<option value="' + escape(p.id) + '"' + (p.id === data.selected ? ' selected' : '') + '>' + escape(p.name) + '</option>';});
			html += '</select></label><button class="button" name="createRosterProfile">New list</button></div>';
			if (profile) html += '<details class="library-secondary"><summary>Manage list</summary><div class="library-actions"><button class="button" name="renameRosterProfile">Rename</button><button class="button" name="deleteRosterProfile">Delete</button></div></details>';
			html += '</section>';
			if (profile) {
				var members = profile.species.filter(function (id) {return !Dex.isSpeciesHidden(id);});
				html += '<details class="library-step roster-manager" open><summary><span class="library-step-number">2</span> Add Pokémon</summary><label class="library-search-label">Search Pokémon or forms<input class="textbox roster-species-search" type="search" placeholder="e.g. Raichu or Raichu-Alola" autocomplete="off" /></label><div class="roster-species-matches" aria-live="polite">Type a name, then choose Add.</div><details class="roster-members"' + (members.length <= 8 ? ' open' : '') + '><summary>In this list · ' + members.length + ' Pokémon / forms</summary><div class="roster-chips">';
				html += members.length ? members.map(function (id) {var name = escape(Dex.species.get(id).name); return '<button class="button roster-chip" name="removeRosterSpecies" value="' + id + '" title="Remove from list; keep team and saved sets" aria-label="Remove ' + name + ' from list">' + name + ' <span aria-hidden="true">×</span></button>';}).join(' ') : '<p class="library-empty">This list is empty. Search above to add your first Pokémon.</p>';
				html += '</div></details><details class="library-help"><summary>Which forms are included?</summary><p>Adding a base species includes its matching Megas. True forms stay separate; remove any entry you do not need.</p></details></details><section class="library-step"><h4><span class="library-step-number">3</span> Use in the builder</h4><label class="library-check"><input type="checkbox" class="roster-profile-filter"' + (data.enabled ? ' checked' : '') + ' /> Filter Pokémon choices to this list</label><p class="tools-note">Your current team stays unchanged.</p></section>';
			} else html += '<div class="library-empty"><p>Create or choose a list, then search for Pokémon to add. Lists filter choices without changing your team.</p></div>';
			if (data.deleted) html += '<p class="roster-undo" role="status">Deleted “' + escape(data.deleted.profile.name) + '”. <button class="button" name="undoRosterDelete">Undo delete</button></p>';
			return html + '<p class="roster-edit-status" role="status" aria-live="polite">' + (this.rosterRemovalUndo && this.rosterRemovalUndo.profile === data.selected ? 'Removed from list. <button class="button" name="undoRosterSpeciesRemoval">Undo</button>' : '') + '</p></div>';
		},
		saveRosterProfiles: function (data) {
			this.cancelRosterImport();
			Storage.prefs('rosterprofiles', data);
			this.$('.roster-page [name=previewRosterImport][value=add], .roster-page [name=previewRosterImport][value=replace]').prop('disabled', !data.selected).attr('title', data.selected ? '' : 'Choose a Pokémon list first');
			var open = this.$('.roster-manager').prop('open'), membersOpen = this.$('.roster-members').prop('open');
			var query = this.$('.roster-species-search').val() || '';
			this.$('.roster-profiles').replaceWith(this.renderRosterProfiles());
			this.$('.roster-manager').prop('open', open); if (membersOpen !== undefined) this.$('.roster-members').prop('open', membersOpen);
			this.$('.roster-species-search').val(query);
			this.searchRosterSpecies();
			if (this.search && this.curChartType in this.searchChartTypes && this.search.engine.typedSearch) {
				this.search.engine.query = undefined;
				this.search.find(this.search.q || '');
			}
		},
		rosterProfileChange: function (event) {
			var data = this.rosterData();
			data.selected = event.currentTarget.value;
			if (!data.selected) data.enabled = false;
			this.saveRosterProfiles(data);
		},
		rosterFilterChange: function (event) {
			var data = this.rosterData();
			data.enabled = event.currentTarget.checked;
			this.saveRosterProfiles(data);
		},
		createRosterProfile: function () {
			var self = this;
			app.addPopupPrompt('Roster name:', 'Create', function (name) {
				name = name.trim().slice(0, 80);
				if (!name) return;
				var data = self.rosterData();
				data.selected = Date.now().toString(36) + Math.random().toString(36).slice(2);
				data.profiles.push({id: data.selected, name: name, species: []});
				self.saveRosterProfiles(data);
				var input = self.profilesView && self.$('.roster-species-search')[0]; if (input) input.focus({preventScroll:true});
			});
		},
		renameRosterProfile: function () {
			var self = this;
			var data = this.rosterData();
			var profile = data.profiles.find(function (p) { return p.id === data.selected; });
			if (!profile) return;
			app.addPopupPrompt('New roster name:', 'Rename', function (name) {
				name = name.trim().slice(0, 80);
				if (!name) return;
				profile.name = name;
				self.saveRosterProfiles(data);
			});
		},
		deleteRosterProfile: function () {
			var data = this.rosterData();
			var index = data.profiles.findIndex(function (p) { return p.id === data.selected; });
			if (index < 0) return;
			data.deleted = {profile: data.profiles[index], index: index, enabled: data.enabled};
			data.profiles.splice(index, 1);
			data.selected = '';
			data.enabled = false;
			this.saveRosterProfiles(data);
		},
		undoRosterDelete: function () {
			var data = this.rosterData();
			var deleted = data.deleted;
			if (!deleted) return;
			if (!data.profiles.some(function (p) { return p.id === deleted.profile.id; })) {
				data.profiles.splice(deleted.index, 0, deleted.profile);
			}
			data.selected = deleted.profile.id;
			data.enabled = deleted.enabled;
			delete data.deleted;
			this.saveRosterProfiles(data);
		},
		searchRosterSpecies: function () {
			var query = toID(this.$('.roster-species-search').val() || '');
			var data = this.rosterData();
			var profile = data.profiles.find(function (p) { return p.id === data.selected; });
			if (!profile) return;
			var matches = [];
			var seen = {};
			if (query) for (var key in window.BattlePokedex) {
				if (key.indexOf(query) < 0) continue;
				var id = this.rosterSpeciesID(key);
				if (!id || seen[id] || DexSearch.isHiddenCosmeticPattern(id) || DexSearch.pokemonPickerTraits(Dex.species.get(id)).totem) continue;
				seen[id] = true;
				var added = profile.species.indexOf(id) >= 0;
				matches.push('<button class="button roster-species-action" name="' + (added ? 'removeRosterSpecies' : 'addRosterSpecies') + '" value="' + id + '">' + BattleLog.escapeHTML(Dex.species.get(id).name) + (added ? ' — Remove' : ' — Add') + '</button>');
				if (matches.length === 20) break;
			}
			this.$('.roster-species-matches').html(matches.join(' ') || (query ? 'No matching species. Try another name.' : 'Type a name to add species.'));
		},
		addRosterSpecies: function (id) { this.editRosterSpecies(id, false); },
		removeRosterSpecies: function (id) { this.editRosterSpecies(id, true); },
		persistRosterChange: function (data) {
			if (Storage.prefs.queue && Storage.prefs.queue.length) {this.$('.roster-edit-status').text('Please wait for the current save, then try again.'); return false;}
			try {
				window.localStorage.setItem('showdown_prefs', JSON.stringify(Object.assign({}, Storage.prefs.data, {rosterprofiles: data})));
			} catch (error) {
				this.$('.roster-edit-status').text('Could not save this change. Your list is unchanged. Allow site storage or free up space and try again.');
				return false;
			}
			this.saveRosterProfiles(data);
			return true;
		},
		editRosterSpecies: function (id, remove) {
			var data = JSON.parse(JSON.stringify(this.rosterData()));
			var profile = data.profiles.find(function (p) { return p.id === data.selected; });
			id = this.rosterSpeciesID(id);
			if (!profile || !id) return;
			var position = profile.species.indexOf(id), scroll = this.$el.scrollTop();
			if (remove && position < 0) return;
			if (remove) profile.species.splice(position, 1);
			else this.rosterExpandedSpecies(id).forEach(function (entry) { if (profile.species.indexOf(entry) < 0) profile.species.push(entry); });
			if (!this.persistRosterChange(data)) return;
			if (remove) {
				this.rosterRemovalUndo = {profile: profile.id, entries: [{id: id, index: position}]};
				this.showRosterRemovalUndo();
				var next = this.$('[name=removeRosterSpecies]').eq(Math.min(position, profile.species.length - 1))[0] || this.$('[name=undoRosterSpeciesRemoval]')[0];
				if (next) next.focus({preventScroll: true});
			} else {
				var searchInput = this.$('.roster-species-search')[0];
				if (searchInput) searchInput.focus({preventScroll:true});
				this.$('.roster-edit-status').prepend('Added to roster. ');
			}
			this.$el.scrollTop(scroll);
		},
		showRosterRemovalUndo: function () {
			this.$('.roster-edit-status').html('Removed from roster. Team and saved builds unchanged. <button class="button small" name="undoRosterSpeciesRemoval">Undo</button>');
		},
		undoRosterSpeciesRemoval: function () {
			var undo = this.rosterRemovalUndo;
			if (!undo) return;
			var data = JSON.parse(JSON.stringify(this.rosterData()));
			var profile = data.profiles.find(function (p) { return p.id === undo.profile; });
			if (!profile) return this.$('.roster-edit-status').text('That roster no longer exists.');
			undo.entries.forEach(function (entry) { if (profile.species.indexOf(entry.id) < 0) profile.species.splice(Math.min(entry.index, profile.species.length), 0, entry.id); });
			if (!this.persistRosterChange(data)) return;
			this.rosterRemovalUndo = null;
			this.$('.roster-edit-status, .set-profile-status').text('Restored to roster. Team unchanged.');
		},

		destroySearch: function () {
			if (this.search) this.search.destroy();
			this.search = null;
			this.$el.off('scroll.teambuilderSearch');
		},

		updateSetView: function () {
			this.destroySearch();
			// pokemon
			var buf = '<div class="pad">';
			buf += '<button name="back" class="button"><i class="fa fa-chevron-left"></i> Team</button></div>';
			if (this.deletedSet) buf += '<p class="set-removal-status" role="status">Removed from team. <button name="undeleteSet" class="button small">Undo</button></p>';
			buf += '<div class="teambar">';
			buf += this.renderTeambar();
			buf += '</div>';

			// pokemon
			buf += '<div class="teamchartbox individual">';
			buf += '<ol class="teamchart">';
			buf += this.renderSet(this.curSet, this.curSetLoc);
			buf += '</ol>';
			buf += '</div>';

			// results
			this.chartPrevSearch = '[init]';
			buf += '<div class="teambuilder-results"><div class="picker-return-bar"><button type="button" class="button" name="returnToPokemonEditor">↑ Back to Pokémon</button></div>' + this.renderRosterProfiles() + this.renderPokemonPickerFilters() + '<div class="roster-search-results"></div></div>';

			// import/export
			buf += '<div class="teambuilder-pokemon-import">';
			buf += '<div class="pokemonedit-buttons"><button name="closePokemonImport" class="button"><i class="fa fa-chevron-left"></i> Back</button> <button name="savePokemonImport" class="button"><i class="fa fa-floppy-o"></i> Save</button></div>';
			buf += '<textarea class="pokemonedit textbox" rows="14"></textarea>';
			buf += '<div class="teambuilder-import-smogon-sets"></div>';
			buf += '</div>';

			this.$el.html('<div class="teamwrapper editing-set">' + buf + '</div>');
			if ($(window).width() < 640) this.show();
			this.$chart = this.$('.roster-search-results');
			this.search = new BattleSearch(this.$chart, this.$el);
			// These lists scroll with the room rather than an internal results viewport.
			this.search.renderAll = true;
			this.search.engine.pickerOptions = this.pokemonPickerOptions();
			var room = this;
			this.search.rosterFilter = function (rows) {
				var data = room.rosterData();
				var profile = data.profiles.find(function (p) { return p.id === data.selected; });
				if (data.enabled && profile) rows = rows.filter(function (row) {
					return row[0] !== 'pokemon' || profile.species.indexOf(room.rosterSpeciesID(row[1])) >= 0;
				});
				rows = rows.filter(function (row, index) {
					if (row[0] !== 'header') return true;
					for (var i = index + 1; i < rows.length && rows[i][0] !== 'header'; i++) {
						if (rows[i][0] === 'pokemon') return true;
					}
					return false;
				});
				room.updatePokemonPickerStatus(rows);
				return rows;
			};
			var self = this;
			// fun fact: Backbone DOM events don't support scroll...
			// I guess scroll doesn't bubble like other events
			this.$el.off('scroll.teambuilderSearch').on('scroll.teambuilderSearch', function () {
				if (self.curChartType in self.searchChartTypes) {
					self.search.updateScroll();
				}
			});
		},
		updateSetTop: function () {
			this.$('.teambar').html(this.renderTeambar());
			this.$('.teamchart').first().html(this.renderSet(this.curSet, this.curSetLoc));
		},
		renderTeambar: function () {
			var buf = '';
			var isAdd = false;
			if (this.curSetList.length && !this.curSetList[this.curSetList.length - 1].species && this.curSetLoc !== this.curSetList.length - 1) {
				this.curSetList.splice(this.curSetList.length - 1, 1);
			}
			// if in a box, try to show at least 2 and up to 4 other pokemon in each direction
			// but don't step outside the array bounds (obviously)
			var start = 0;
			var end = this.curSetList.length;
			if (end > 6 || (end === 6 && this.curTeam.capacity > 6)) {
				start = this.curSetLoc - 2;
				if (start < 0) start = 0;
				if (start + 5 > end) start = end - 5;
				end = start + 5;
			}
			for (var i = start; i < end; i++) {
				var set = this.curSetList[i];
				var pokemonicon = '<span class="picon pokemonicon-' + i + '" style="' + Dex.getPokemonIcon(Dex.getAbilityFormPreviewSet(set)) + '"></span>';
				var slotLabel = BattleLog.escapeHTML((i + 1) + ': ' + (set.name ? set.name + ' (' + set.species + ')' : set.species || 'Add Pokemon'));
				if (!set.species) {
					buf += '<button disabled class="addpokemon" aria-label="Add Pok&eacute;mon"><i class="fa fa-plus"></i></button> ';
					isAdd = true;
				} else if (i == this.curSetLoc) {
					buf += '<button disabled class="pokemon" aria-current="true" title="' + slotLabel + '" aria-label="' + slotLabel + '">' + pokemonicon + BattleLog.escapeHTML(set.name || this.curTeam.dex.species.get(set.species).baseSpecies || '<i class="fa fa-plus"></i>') + '</button> ';
				} else {
					buf += '<button name="selectPokemon" value="' + i + '" class="pokemon" title="' + slotLabel + '" aria-label="' + slotLabel + '">' + pokemonicon + BattleLog.escapeHTML(set.name || this.curTeam.dex.species.get(set.species).baseSpecies) + '</button> ';
				}
			}
			if (this.curSetList.length < this.curTeam.capacity && !isAdd) {
				buf += '<button name="addPokemon"><i class="fa fa-plus"></i></button> ';
			}
			return buf;
		},
		updatePokemonSprite: function () {
			var set = this.curSet;
			if (!set) return;

			this.$('.setchart').attr('style', Dex.getTeambuilderSprite(Dex.getAbilityFormPreviewSet(set, this.curTeam.dex), this.curTeam.gen));

			this.$('.pokemonicon-' + this.curSetLoc).css('background', Dex.getPokemonIcon(Dex.getAbilityFormPreviewSet(set)).substr(11));

			var item = this.curTeam.dex.items.get(set.item);
			if (item.id) {
				this.$('.setcol-details .itemicon').css('background', Dex.getItemIcon(item).substr(11));
			} else {
				this.$('.setcol-details .itemicon').css('background', 'none');
			}

			var previewSpecies = Dex.getAbilityFormPreview(set, this.curTeam.dex).species;
			this.$('.setcell-typeicons').html(previewSpecies.types.map(function (type) { return Dex.getTypeIcon(type); }).join(''));
			this.updateStatGraph();
		},
		updateStatGraph: function () {
			var set = this.curSet;
			if (!set) return;

			var stats = {hp:'', atk:'', def:'', spa:'', spd:'', spe:''};

			var supportsEVs = !this.curTeam.format.includes('letsgo');

			// stat cell
			var buf = '<span class="statrow statrow-head"><label></label> <span class="statgraph"></span> <em>' + (supportsEVs ? 'EV' : 'AV') + '</em></span>';
			var defaultEV = (this.curTeam.gen > 2 ? 0 : 252);
			for (var stat in stats) {
				if (stat === 'spd' && this.curTeam.gen === 1) continue;
				stats[stat] = this.getStat(stat, set);
				var ev = (set.evs[stat] === undefined ? defaultEV : set.evs[stat]);
				var evBuf = '<em>' + (ev === defaultEV ? '' : ev) + '</em>';
				if (BattleNatures[set.nature] && BattleNatures[set.nature].plus === stat) {
					evBuf += '<small>+</small>';
				} else if (BattleNatures[set.nature] && BattleNatures[set.nature].minus === stat) {
					evBuf += '<small>&minus;</small>';
				}
				var width = stats[stat] * 75 / 504;
				if (stat == 'hp') width = stats[stat] * 75 / 704;
				if (width > 75) width = 75;
				var color = Math.floor(stats[stat] * 180 / 714);
				if (color > 360) color = 360;
				var statName = this.curTeam.gen === 1 && stat === 'spa' ? 'Spc' : BattleStatNames[stat];
				buf += '<span class="statrow"><label>' + statName + '</label> <span class="statgraph"><span style="width:' + width + 'px;background:hsl(' + color + ',40%,75%);"></span></span> ' + evBuf + '</span>';
			}
			this.$('button[name=stats]').html(buf);

			if (this.curChartType !== 'stats') return;

			buf = '<div></div>';
			for (var stat in stats) {
				if (stat === 'spd' && this.curTeam.gen === 1) continue;
				buf += '<div><b>' + stats[stat] + '</b></div>';
			}
			this.$chart.find('.statscol').html(buf);

			buf = '<div></div>';
			var totalev = 0;
			for (var stat in stats) {
				if (stat === 'spd' && this.curTeam.gen === 1) continue;
				var width = stats[stat] * 180 / 504;
				if (stat == 'hp') width = stats[stat] * 180 / 704;
				if (width > 179) width = 179;
				var color = Math.floor(stats[stat] * 180 / 714);
				if (color > 360) color = 360;
				buf += '<div><em><span style="width:' + Math.floor(width) + 'px;background:hsl(' + color + ',85%,45%);border-color:hsl(' + color + ',85%,35%)"></span></em></div>';
				totalev += (set.evs[stat] || 0);
			}

			if (this.curTeam.gen > 2 && supportsEVs) buf += '<div><em>Remaining:</em></div>';
			this.$chart.find('.graphcol').html(buf);

			if (this.curTeam.gen <= 2) return;
			if (supportsEVs) {
				var maxEv = 510;
				if (totalev <= maxEv) {
					this.$chart.find('.totalev').html('<em>' + (totalev > (maxEv - 2) ? 0 : (maxEv - 2) - totalev) + '</em>');
				} else {
					this.$chart.find('.totalev').html('<b>' + (maxEv - totalev) + '</b>');
				}
			}
			this.$chart.find('select[name=nature]').val(set.nature || 'Serious');
		},
		curChartType: '',
		curChartName: '',
		searchChartTypes: {
			pokemon: 'pokemon',
			ability: 'abilities',
			move: 'moves',
			item: 'items'
		},
		updateChart: function (pokemonChanged, wasIncomplete) {
			if (!this.search) return;
			var type = this.curChartType;
			this.$('.pokemon-picker-filters').prop('hidden', type !== 'pokemon');
			if (type === 'stats') {
				this.search.qType = null;
				this.search.qName = null;
				this.updateStatForm();
				return;
			}
			if (type === 'details') {
				this.search.qType = null;
				this.search.qName = null;
				this.updateDetailsForm();
				return;
			}

			var $inputEl = this.$('input[name=' + this.curChartName + ']');
			var q = $inputEl.val();

			if (pokemonChanged || this.search.qName !== this.curChartName) {
				var cur = {};
				cur[toID(q)] = 1; // make sure selected one is first
				if (type === 'move') {
					cur[toID(this.$('input[name=move1]').val())] = 1;
					cur[toID(this.$('input[name=move2]').val())] = 1;
					cur[toID(this.$('input[name=move3]').val())] = 1;
					cur[toID(this.$('input[name=move4]').val())] = 1;
				}
				if (type !== this.search.qType) {
					this.$chart.scrollTop(0);
				}
				this.search.$inputEl = $inputEl;
				this.search.setType(type, this.curTeam.format || 'gen9', this.curSet, cur);
				this.qInitial = q;
				this.search.qName = this.curChartName;
				if (wasIncomplete) {
					if (this.search.find(q)) {
						if (this.search.q) this.$chart.find('a').first().addClass('hover');
					}
				}
			} else if (q !== this.qInitial) {
				this.qInitial = undefined;
				if (this.search.find(q)) {
					if (this.search.q) this.$chart.find('a').first().addClass('hover');
				}
			}
		},
		selectPokemon: function (i) {
			i = +i;
			var set = this.curSetList[i];
			if (set) {
				if (this.curSet === set) { this.returnToPokemonEditor(); return; }
				this.curSet = set;
				this.curSetLoc = i;
				if (!this.curChartName) {
					this.curChartName = 'details';
					this.curChartType = 'details';
				}
				if (this.curChartType in this.searchChartTypes) {
					this.update();
					this.updateChart(true);
					this.focusChartInput(this.curChartName, true);
				} else {
					this.update();
					this.updateChart(true);
				}
			}
		},
		stats: function (i, button) {
			if (!this.curSet) this.selectPokemon($(button).closest('li').val());
			this.curChartName = 'stats';
			this.curChartType = 'stats';
			this.updateChart();
		},
		details: function (i, button) {
			if (!this.curSet) this.selectPokemon($(button).closest('li').val());
			this.curChartName = 'details';
			this.curChartType = 'details';
			this.updateChart();
		},

		/*********************************************************
		 * Set stat form
		 *********************************************************/

		plus: '',
		minus: '',
		smogdexLink: function (s) {
			var species = this.curTeam.dex.species.get(s);
			var format = this.curTeam && this.curTeam.format;
			var smogdexid = toID(species.baseSpecies);

			if (species.id === 'meowstic') {
				smogdexid = 'meowstic-m';
			} else if (species.forme) {
				switch (species.baseSpecies) {
				case 'Alcremie':
				case 'Basculin':
				case 'Burmy':
				case 'Castform':
				case 'Cherrim':
				case 'Deerling':
				case 'Flabebe':
				case 'Floette':
				case 'Florges':
				case 'Gastrodon':
				case 'Genesect':
				case 'Keldeo':
				case 'Mimikyu':
				case 'Minior':
				case 'Pikachu':
				case 'Polteageist':
				case 'Sawsbuck':
				case 'Shellos':
				case 'Sinistea':
				case 'Vivillon':
					break;
				default:
					smogdexid += '-' + toID(species.forme);
					break;
				}
			}

			var generationNumber = 9;
			if (format.substr(0, 3) === 'gen') {
				var number = parseInt(format.charAt(3), 10);
				if (1 <= number && number <= 8) {
					generationNumber = number;
				}
				format = format.substr(4);
			}
			var generation = ['rb', 'gs', 'rs', 'dp', 'bw', 'xy', 'sm', 'ss', 'sv'][generationNumber - 1];
			if (format === 'battlespotdoubles') {
				smogdexid += '/vgc15';
			} else if (format === 'doublesou' || format === 'doublesuu') {
				smogdexid += '/doubles';
			} else if (format === 'ou' || format === 'uu' || format === 'ru' || format === 'nu' || format === 'pu' || format === 'lc' || format === 'monotype' || format === 'mixandmega' || format === 'nfe' || format === 'nationaldex' || format === 'stabmons' || format === '1v1' || format === 'almostanyability') {
				smogdexid += '/' + format;
			} else if (format === 'balancedhackmons') {
				smogdexid += '/bh';
			} else if (format === 'anythinggoes') {
				smogdexid += '/ag';
			} else if (format === 'nationaldexag') {
				smogdexid += '/national-dex-ag';
			}
			return 'http://smogon.com/dex/' + generation + '/pokemon/' + smogdexid + '/';
		},
		updateStatForm: function (setGuessed) {
			if (this.search) this.search.cancelRendering();
			var buf = '';
			var set = this.curSet;
			var selectedForm = this.currentFormPreview && this.currentFormPreview(set);
			if (selectedForm) { set = Object.assign({}, set, {species: selectedForm.name, ability: selectedForm.ability}); }
			var species = Dex.getAbilityFormPreview(set, this.curTeam.dex).species;

			var baseStats = Dex.getAbilityFormPreview(set, this.curTeam.dex).baseStats;

			buf += '<div class="resultheader"><h3>EVs' + (selectedForm ? ' — Preview: ' + BattleLog.escapeHTML(selectedForm.name) : '') + '</h3></div>';
			buf += '<div class="statform">';
			var guess = new BattleStatGuesser(this.curTeam.format).guess(set);
			var role = guess.role;

			var guessedEVs = guess.evs;
			var guessedPlus = guess.plusStat;
			var guessedMinus = guess.minusStat;
			buf += '<p class="suggested"><small>Guessed spread:';
			if (role === '?') {
				buf += ' (Please choose 4 moves to get a guessed spread) (<a target="_blank" href="' + this.smogdexLink(species) + '">Smogon&nbsp;analysis</a>)</small></p>';
			} else {
				buf += ' </small><button name="setStatFormGuesses" class="button">' + role + ': ';
				for (var i in BattleStatNames) {
					if (guessedEVs[i]) {
						var statName = this.curTeam.gen === 1 && i === 'spa' ? 'Spc' : BattleStatNames[i];
						buf += '' + guessedEVs[i] + ' ' + statName + ' / ';
					}
				}
				if (guessedPlus && guessedMinus) buf += ' (+' + BattleStatNames[guessedPlus] + ', -' + BattleStatNames[guessedMinus] + ')';
				else buf = buf.slice(0, -3);
				buf += '</button><small> (<a target="_blank" href="' + this.smogdexLink(species) + '">Smogon&nbsp;analysis</a>)</small></p>';
				// buf += ' <small>(' + role + ' | bulk: phys ' + Math.round(guess.moveCount.physicalBulk/1000) + ' + spec ' + Math.round(guess.moveCount.specialBulk/1000) + ' = ' + Math.round(guess.moveCount.bulk/1000) + ')</small>';
			}

			if (setGuessed) {
				set.evs = guessedEVs;
				this.plus = guessedPlus;
				this.minus = guessedMinus;
				this.updateNature();

				this.save();
				this.updateStatGraph();
				this.natureChange();
				return;
			}

			var stats = {hp:'', atk:'', def:'', spa:'', spd:'', spe:''};
			if (this.curTeam.gen === 1) delete stats.spd;
			if (!set) return;
			var nature = BattleNatures[set.nature || 'Serious'];
			if (!nature) nature = {};

			var supportsEVs = !this.curTeam.format.includes('letsgo');
			// var supportsAVs = !supportsEVs && this.curTeam.format.endsWith('norestrictions');
			var defaultEV = this.curTeam.gen <= 2 ? 252 : 0;
			var maxEV = supportsEVs ? 252 : 200;
			var stepEV = supportsEVs ? 4 : 1;

			// label column
			buf += '<div class="col labelcol"><div></div>';
			buf += '<div><label>HP</label></div><div><label>Attack</label></div><div><label>Defense</label></div><div>';
			if (this.curTeam.gen === 1) {
				buf += '<label>Special</label></div>';
			} else {
				buf += '<label>Sp. Atk.</label></div><div><label>Sp. Def.</label></div>';
			}

			buf += '<div><label>Speed</label></div></div>';

			buf += '<div class="col basestatscol"><div><em>Base</em></div>';
			for (var i in stats) {
				buf += '<div><b>' + baseStats[i] + '</b></div>';
			}
			buf += '</div>';

			buf += '<div class="col graphcol"><div></div>';
			for (var i in stats) {
				stats[i] = this.getStat(i);
				var width = stats[i] * 180 / 504;
				if (i == 'hp') width = Math.floor(stats[i] * 180 / 704);
				if (width > 179) width = 179;
				var color = Math.floor(stats[i] * 180 / 714);
				if (color > 360) color = 360;
				buf += '<div><em><span style="width:' + Math.floor(width) + 'px;background:hsl(' + color + ',85%,45%);border-color:hsl(' + color + ',85%,35%)"></span></em></div>';
			}
			if (this.curTeam.gen > 2 && supportsEVs) buf += '<div><em>Remaining:</em></div>';
			buf += '</div>';

			buf += '<div class="col evcol"><div><strong>' + (supportsEVs ? 'EVs' : 'AVs') + '</strong></div>';
			var totalev = 0;
			this.plus = '';
			this.minus = '';
			for (var i in stats) {
				var val;
				val = '' + ((set.evs[i] === undefined ? defaultEV : set.evs[i]) || '');
				if (nature.plus === i) {
					val += '+';
					this.plus = i;
				}
				if (nature.minus === i) {
					val += '-';
					this.minus = i;
				}
				buf += '<div><input type="text" name="stat-' + i + '" value="' + val + '" class="textbox inputform numform" /></div>';
				totalev += (set.evs[i] || 0);
			}
			if (this.curTeam.gen > 2 && supportsEVs) {
				var maxTotalEVs = 510;
				if (totalev <= maxTotalEVs) {
					buf += '<div class="totalev"><em>' + (totalev > (maxTotalEVs - 2) ? 0 : (maxTotalEVs - 2) - totalev) + '</em></div>';
				} else {
					buf += '<div class="totalev"><b>' + (maxTotalEVs - totalev) + '</b></div>';
				}
			}
			buf += '</div>';

			buf += '<div class="col evslidercol"><div></div>';
			for (var i in stats) {
				if (i === 'spd' && this.curTeam.gen === 1) continue;
				buf += '<div><input type="range" name="evslider-' + i + '" value="' + BattleLog.escapeHTML(set.evs[i] === undefined ? '' + defaultEV : '' + set.evs[i]) + '" min="0" max="' + maxEV + '" step="' + stepEV + '" class="evslider" tabindex="-1" aria-hidden="true" /></div>';
			}
			buf += '</div>';

			if (this.curTeam.gen > 2) {
				buf += '<div class="col ivcol"><div><strong>IVs</strong></div>';
				if (!set.ivs) set.ivs = {};
				for (var i in stats) {
					if (set.ivs[i] === undefined || isNaN(set.ivs[i])) set.ivs[i] = 31;
					var val = '' + (set.ivs[i]);
					buf += '<div><input type="number" name="iv-' + i + '" value="' + BattleLog.escapeHTML(val) + '" class="textbox inputform numform" min="0" max="31" step="1" /></div>';
				}
				var hpType = '';
				if (set.moves) {
					for (var i = 0; i < set.moves.length; i++) {
						var moveid = toID(set.moves[i]);
						if (moveid.slice(0, 11) === 'hiddenpower') {
							hpType = moveid.slice(11);
						}
					}
				}
				if (hpType && !this.canHyperTrain(set)) {
					var hpIVs;
					switch (hpType) {
					case 'dark':
						hpIVs = ['111111']; break;
					case 'dragon':
						hpIVs = ['011111', '101111', '110111']; break;
					case 'ice':
						hpIVs = ['010111', '100111', '111110']; break;
					case 'psychic':
						hpIVs = ['011110', '101110', '110110']; break;
					case 'electric':
						hpIVs = ['010110', '100110', '111011']; break;
					case 'grass':
						hpIVs = ['011011', '101011', '110011']; break;
					case 'water':
						hpIVs = ['100011', '111010']; break;
					case 'fire':
						hpIVs = ['101010', '110010']; break;
					case 'steel':
						hpIVs = ['100010', '111101']; break;
					case 'ghost':
						hpIVs = ['101101', '110101']; break;
					case 'bug':
						hpIVs = ['100101', '111100', '101100']; break;
					case 'rock':
						hpIVs = ['001100', '110100', '100100']; break;
					case 'ground':
						hpIVs = ['000100', '111001', '101001']; break;
					case 'poison':
						hpIVs = ['001001', '110001', '100001']; break;
					case 'flying':
						hpIVs = ['000001', '111000', '101000']; break;
					case 'fighting':
						hpIVs = ['001000', '110000', '100000']; break;
					}
					buf += '<div style="margin-left:-80px;text-align:right"><select name="ivspread" class="button">';
					buf += '<option value="" selected>HP ' + hpType.charAt(0).toUpperCase() + hpType.slice(1) + ' IVs</option>';

					var minStat = this.curTeam.gen >= 6 ? 0 : 2;

					buf += '<optgroup label="min Atk">';
					for (var i = 0; i < hpIVs.length; i++) {
						var spread = '';
						for (var j = 0; j < 6; j++) {
							if (j) spread += '/';
							spread += (j === 1 ? minStat : 30) + parseInt(hpIVs[i].charAt(j), 10);
						}
						buf += '<option value="' + spread + '">' + spread + '</option>';
					}
					buf += '</optgroup>';
					buf += '<optgroup label="min Atk, min Spe">';
					for (var i = 0; i < hpIVs.length; i++) {
						var spread = '';
						for (var j = 0; j < 6; j++) {
							if (j) spread += '/';
							spread += (j === 5 || j === 1 ? minStat : 30) + parseInt(hpIVs[i].charAt(j), 10);
						}
						buf += '<option value="' + spread + '">' + spread + '</option>';
					}
					buf += '</optgroup>';
					buf += '<optgroup label="max all">';
					for (var i = 0; i < hpIVs.length; i++) {
						var spread = '';
						for (var j = 0; j < 6; j++) {
							if (j) spread += '/';
							spread += 30 + parseInt(hpIVs[i].charAt(j), 10);
						}
						buf += '<option value="' + spread + '">' + spread + '</option>';
					}
					buf += '</optgroup>';
					buf += '<optgroup label="min Spe">';
					for (var i = 0; i < hpIVs.length; i++) {
						var spread = '';
						for (var j = 0; j < 6; j++) {
							if (j) spread += '/';
							spread += (j === 5 ? minStat : 30) + parseInt(hpIVs[i].charAt(j), 10);
						}
						buf += '<option value="' + spread + '">' + spread + '</option>';
					}
					buf += '</optgroup>';

					buf += '</select></div>';
				} else {
					buf += '<div style="margin-left:-80px;text-align:right"><select name="ivspread" class="button">';
					buf += '<option value="" selected>IV spreads</option>';

					buf += '<optgroup label="min Atk">';
					buf += '<option value="31/0/31/31/31/31">31/0/31/31/31/31</option>';
					buf += '</optgroup>';
					buf += '<optgroup label="min Atk, min Spe">';
					buf += '<option value="31/0/31/31/31/0">31/0/31/31/31/0</option>';
					buf += '</optgroup>';
					buf += '<optgroup label="max all">';
					buf += '<option value="31/31/31/31/31/31">31/31/31/31/31/31</option>';
					buf += '</optgroup>';
					buf += '<optgroup label="min Spe">';
					buf += '<option value="31/31/31/31/31/0">31/31/31/31/31/0</option>';
					buf += '</optgroup>';

					buf += '</select></div>';
				}
				buf += '</div>';
			} else {
				buf += '<div class="col ivcol"><div><strong>DVs</strong></div>';
				if (!set.ivs) set.ivs = {};
				for (var i in stats) {
					if (set.ivs[i] === undefined || isNaN(set.ivs[i])) set.ivs[i] = 31;
					var val = '' + Math.floor(set.ivs[i] / 2);
					buf += '<div><input type="number" name="iv-' + i + '" value="' + BattleLog.escapeHTML(val) + '" class="textbox inputform numform" min="0" max="15" step="1" /></div>';
				}
				buf += '</div>';
			}

			buf += '<div class="col statscol"><div></div>';
			for (var i in stats) {
				buf += '<div><b>' + stats[i] + '</b></div>';
			}
			buf += '</div>';

			if (this.curTeam.gen > 2) {
				buf += '<p style="clear:both">Nature: <select name="nature" class="button">';
				for (var i in BattleNatures) {
					var curNature = BattleNatures[i];
					buf += '<option value="' + i + '"' + (curNature === nature ? 'selected="selected"' : '') + '>' + i;
					if (curNature.plus) {
						buf += ' (+' + BattleStatNames[curNature.plus] + ', -' + BattleStatNames[curNature.minus] + ')';
					}
					buf += '</option>';
				}
				buf += '</select></p>';

				buf += '<p><em>Protip:</em> You can also set natures by typing <kbd>+</kbd> and <kbd>-</kbd> next to a stat.</p>';
			}

			buf += '</div>';
			this.$chart.html(buf);
		},
		setStatFormGuesses: function () {
			this.updateStatForm(true);
		},
		setSlider: function (stat, val) {
			this.$chart.find('input[name=evslider-' + stat + ']').val(val || 0);
		},
		updateNature: function () {
			var set = this.curSet;
			if (!set) return;

			if (this.plus === '' || this.minus === '') {
				set.nature = 'Serious';
			} else {
				for (var i in BattleNatures) {
					if (BattleNatures[i].plus === this.plus && BattleNatures[i].minus === this.minus) {
						set.nature = i;
						break;
					}
				}
			}
		},
		statChange: function (e) {
			var inputName = '';
			inputName = e.currentTarget.name;
			var val = Math.abs(parseInt(e.currentTarget.value, 10));
			var supportsEVs = !this.curTeam.format.includes('letsgo');
			var supportsAVs = !supportsEVs && this.curTeam.format.endsWith('norestrictions');
			var set = this.curSet;
			if (!set) return;

			if (inputName.substr(0, 5) === 'stat-') {
				// EV
				// Handle + and -
				var stat = inputName.substr(5);

				var lastchar = e.currentTarget.value.charAt(e.target.value.length - 1);
				var firstchar = e.currentTarget.value.charAt(0);
				var natureChange = true;
				if ((lastchar === '+' || firstchar === '+') && stat !== 'hp') {
					if (this.plus && this.plus !== stat) this.$chart.find('input[name=stat-' + this.plus + ']').val(set.evs[this.plus] || '');
					this.plus = stat;
				} else if ((lastchar === '-' || lastchar === "\u2212" || firstchar === '-' || firstchar === "\u2212") && stat !== 'hp') {
					if (this.minus && this.minus !== stat) this.$chart.find('input[name=stat-' + this.minus + ']').val(set.evs[this.minus] || '');
					this.minus = stat;
				} else if (this.plus === stat) {
					this.plus = '';
				} else if (this.minus === stat) {
					this.minus = '';
				} else {
					natureChange = false;
				}
				if (natureChange) {
					this.updateNature();
				}

				// cap
				if (val > 252) val = 252;
				if (val < 0 || isNaN(val)) val = 0;

				if (set.evs[stat] !== val || natureChange) {
					set.evs[stat] = val;
					if (this.ignoreEVLimits) {
						var evNum = supportsEVs ? 252 : supportsAVs ? 200 : 0;
						if (set.evs['hp'] === undefined) set.evs['hp'] = evNum;
						if (set.evs['atk'] === undefined) set.evs['atk'] = evNum;
						if (set.evs['def'] === undefined) set.evs['def'] = evNum;
						if (set.evs['spa'] === undefined) set.evs['spa'] = evNum;
						if (set.evs['spd'] === undefined) set.evs['spd'] = evNum;
						if (set.evs['spe'] === undefined) set.evs['spe'] = evNum;
					}
					this.setSlider(stat, val);
					this.updateStatGraph();
				}
			} else {
				// IV
				var stat = inputName.substr(3);

				if (this.curTeam.gen <= 2) {
					val *= 2;
					if (val === 30) val = 31;
				}

				if (val > 31 || isNaN(val)) val = 31;
				if (val < 0) val = 0;

				if (!set.ivs) set.ivs = {};
				if (set.ivs[stat] !== val) {
					set.ivs[stat] = val;
					this.updateIVs();
					this.updateStatGraph();
				}
			}
			this.save();
		},
		updateIVs: function () {
			var set = this.curSet;
			if (!set.moves || this.canHyperTrain(set)) return;
			var hasHiddenPower = false;
			for (var i = 0; i < set.moves.length; i++) {
				if (toID(set.moves[i]).slice(0, 11) === 'hiddenpower') {
					hasHiddenPower = true;
					break;
				}
			}
			if (!hasHiddenPower) return;
			var hpTypes = ['Fighting', 'Flying', 'Poison', 'Ground', 'Rock', 'Bug', 'Ghost', 'Steel', 'Fire', 'Water', 'Grass', 'Electric', 'Psychic', 'Ice', 'Dragon', 'Dark'];
			var hpType;
			if (this.curTeam.gen <= 2) {
				var hpDV = Math.floor(set.ivs.hp / 2);
				var atkDV = Math.floor(set.ivs.atk / 2);
				var defDV = Math.floor(set.ivs.def / 2);
				var speDV = Math.floor(set.ivs.spe / 2);
				var spcDV = Math.floor(set.ivs.spa / 2);
				hpType = hpTypes[4 * (atkDV % 4) + (defDV % 4)];
				var expectedHpDV = (atkDV % 2) * 8 + (defDV % 2) * 4 + (speDV % 2) * 2 + (spcDV % 2);
				if (expectedHpDV !== hpDV) {
					set.ivs.hp = expectedHpDV * 2;
					if (set.ivs.hp === 30) set.ivs.hp = 31;
					this.$chart.find('input[name=iv-hp]').val(expectedHpDV);
				}
			} else {
				var hpTypeX = 0;
				var i = 1;
				var stats = {hp: 31, atk: 31, def: 31, spe: 31, spa: 31, spd: 31};
				for (var s in stats) {
					if (set.ivs[s] === undefined) set.ivs[s] = 31;
					hpTypeX += i * (set.ivs[s] % 2);
					i *= 2;
				}
				hpType = hpTypes[Math.floor(hpTypeX * 15 / 63)];
			}
			for (var i = 0; i < set.moves.length; i++) {
				if (toID(set.moves[i]).slice(0, 11) === 'hiddenpower') {
					set.moves[i] = "Hidden Power " + hpType;
					if (i < 4) this.$('input[name=move' + (i + 1) + ']').val("Hidden Power " + hpType);
				}
			}
		},
		statSlide: function (e) {
			var slider = e.currentTarget;
			var stat = slider.name.substr(9);
			var set = this.curSet;
			if (!set) return;
			var val = +slider.value;
			var originalVal = val;
			var result = this.getStat(stat, set, val);
			var supportsEVs = !this.curTeam.format.includes('letsgo');
			var supportsAVs = !supportsEVs && this.curTeam.format.endsWith('norestrictions');
			if (supportsEVs) {
				while (val > 0 && this.getStat(stat, set, val - 4) == result) val -= 4;
			}

			if (supportsEVs && !this.ignoreEVLimits && set.evs) {
				var total = 0;
				for (var i in set.evs) {
					total += (i === stat ? val : set.evs[i]);
				}
				var totalLimit = 508;
				var limit = 252;
				if (total > totalLimit && val - total + totalLimit >= 0) {
					// don't allow dragging beyond 508 EVs
					val = val - total + totalLimit;

					// make sure val is a legal value
					val = +val;
					if (!val || val <= 0) val = 0;
					if (val > limit) val = limit;
				}
			}

			// Don't try this at home.
			// I am a trained professional.
			if (val !== originalVal) slider.value = val;

			if (!set.evs) set.evs = {};
			if (this.ignoreEVLimits) {
				var evNum = supportsEVs ? 252 : supportsAVs ? 200 : 0;
				if (set.evs['hp'] === undefined) set.evs['hp'] = evNum;
				if (set.evs['atk'] === undefined) set.evs['atk'] = evNum;
				if (set.evs['def'] === undefined) set.evs['def'] = evNum;
				if (set.evs['spa'] === undefined) set.evs['spa'] = evNum;
				if (set.evs['spd'] === undefined) set.evs['spd'] = evNum;
				if (set.evs['spe'] === undefined) set.evs['spe'] = evNum;
			}
			set.evs[stat] = val;

			val = '' + (val || '') + (this.plus === stat ? '+' : '') + (this.minus === stat ? '-' : '');
			this.$('input[name=stat-' + stat + ']').val(val);

			this.updateStatGraph();
		},
		statSlided: function (e) {
			this.statSlide(e);
			this.save();
		},
		natureChange: function (e) {
			var set = this.curSet;
			if (!set) return;

			if (e) {
				set.nature = e.currentTarget.value;
			}
			this.plus = '';
			this.minus = '';
			var nature = BattleNatures[set.nature || 'Serious'];
			for (var i in BattleStatNames) {
				var val = '' + (set.evs[i] || '');
				if (nature.plus === i) {
					this.plus = i;
					val += '+';
				}
				if (nature.minus === i) {
					this.minus = i;
					val += '-';
				}
				this.$chart.find('input[name=stat-' + i + ']').val(val);
				if (!e) this.setSlider(i, set.evs[i]);
			}

			this.save();
			this.updateStatGraph();
		},
		ivSpreadChange: function (e) {
			var set = this.curSet;
			if (!set) return;

			var spread = e.currentTarget.value.split('/');
			if (!set.ivs) set.ivs = {};
			if (spread.length !== 6) return;

			var stats = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
			for (var i = 0; i < 6; i++) {
				this.$chart.find('input[name=iv-' + stats[i] + ']').val(spread[i]);
				set.ivs[stats[i]] = parseInt(spread[i], 10);
			}
			$(e.currentTarget).val('');

			this.save();
			this.updateStatGraph();
		},

		/*********************************************************
		 * Set details form
		 *********************************************************/

		updateDetailsForm: function () {
			if (this.search) this.search.cancelRendering();
			var buf = '';
			var set = this.curSet;
			var isLetsGo = this.curTeam.format.includes('letsgo');
			var isBDSP = this.curTeam.format.includes('bdsp');
			var isNatDex = this.curTeam.format.includes('nationaldex') || this.curTeam.format.includes('natdex');
			var isHackmons = this.curTeam.format.includes('hackmons') || this.curTeam.format.endsWith('bh');
			var species = this.curTeam.dex.species.get(set.species);
			var customFormNames = window.getCustomCosmeticFormes ? window.getCustomCosmeticFormes(species) : [];
			if (!set) return;
			buf += '<div class="resultheader"><h3>Details</h3></div>';
			buf += '<form class="detailsform">';

			buf += '<div class="formrow"><label class="formlabel">Level:</label><div><input type="number" min="1" max="100" step="1" name="level" value="' + (typeof set.level === 'number' ? set.level : 100) + '" class="textbox inputform numform" /></div></div>';

			if (this.curTeam.gen > 1) {
				buf += '<div class="formrow"><label class="formlabel">Gender:</label><div>';
				if (species.gender && !isHackmons) {
					var genderTable = {'M': "Male", 'F': "Female", 'N': "Genderless"};
					buf += genderTable[species.gender];
				} else {
					buf += '<label class="checkbox inline"><input type="radio" name="gender" value="M"' + (set.gender === 'M' ? ' checked' : '') + ' /> Male</label> ';
					buf += '<label class="checkbox inline"><input type="radio" name="gender" value="F"' + (set.gender === 'F' ? ' checked' : '') + ' /> Female</label> ';
					if (!isHackmons) {
						buf += '<label class="checkbox inline"><input type="radio" name="gender" value="N"' + (!set.gender ? ' checked' : '') + ' /> Random</label>';
					} else {
						buf += '<label class="checkbox inline"><input type="radio" name="gender" value="N"' + (set.gender === 'N' ? ' checked' : '') + ' /> Genderless</label>';
					}
				}
				buf += '</div></div>';

				if (isLetsGo) {
					buf += '<div class="formrow"><label class="formlabel">Happiness:</label><div><input type="number" name="happiness" value="70" class="textbox inputform numform" /></div></div>';
				} else {
					if (this.curTeam.gen < 8 || isNatDex) buf += '<div class="formrow"><label class="formlabel">Happiness:</label><div><input type="number" min="0" max="255" step="1" name="happiness" value="' + (typeof set.happiness === 'number' ? set.happiness : 255) + '" class="textbox inputform numform" /></div></div>';
				}

				buf += '<div class="formrow"><label class="formlabel">Shiny:</label><div>';
				buf += '<label class="checkbox inline"><input type="radio" name="shiny" value="yes"' + (set.shiny ? ' checked' : '') + ' /> Yes</label> ';
				buf += '<label class="checkbox inline"><input type="radio" name="shiny" value="no"' + (!set.shiny ? ' checked' : '') + ' /> No</label>';
				buf += '</div></div>';


				if (species.canGigantamax || species.forme === 'Gmax') {
					buf += '<div class="formrow"><label class="formlabel">Gigantamax:</label><div>';
					if (species.forme === 'Gmax') {
						buf += 'Yes';
					} else {
						buf += '<label class="checkbox inline"><input type="radio" name="gigantamax" value="yes"' + (' checked') + ' /> Yes</label> ';
						buf += '<label class="checkbox inline"><input type="radio" name="gigantamax" value="no"' + ' /> No</label>';
					}
					buf += '</div></div>';
				}
			}

			if (this.curTeam.gen > 2) {
				buf += '<div class="formrow" style="display:none"><label class="formlabel">Pokeball:</label><div><select name="pokeball" class="button">';
				buf += '<option value=""' + (!set.pokeball ? ' selected="selected"' : '') + '></option>'; // unset
				var balls = this.curTeam.dex.getPokeballs();
				for (var i = 0; i < balls.length; i++) {
					buf += '<option value="' + balls[i] + '"' + (set.pokeball === balls[i] ? ' selected="selected"' : '') + '>' + balls[i] + '</option>';
				}
				buf += '</select></div></div>';
			}

			if (!isLetsGo && (this.curTeam.gen === 7 || isNatDex || (isBDSP && species.baseSpecies === 'Unown'))) {
				buf += '<div class="formrow"><label class="formlabel" title="Hidden Power Type">Hidden Power:</label><div><select name="hptype" class="button">';
				buf += '<option value=""' + (!set.hpType ? ' selected="selected"' : '') + '>(automatic type)</option>'; // unset
				var types = Dex.types.all();
				for (var i = 0; i < types.length; i++) {
					if (types[i].HPivs) {
						buf += '<option value="' + types[i].name + '"' + (set.hpType === types[i].name ? ' selected="selected"' : '') + '>' + types[i].name + '</option>';
					}
				}
				buf += '</select></div></div>';
			}

			if (this.curTeam.gen === 9) {
				buf += '<div class="formrow"><label class="formlabel" title="Tera Type">Tera Type:</label><div>';
				if (species.forceTeraType) {
					buf += species.forceTeraType;
				} else {
					buf += '<select name="teratype" class="button">';
					var types = Dex.types.all();
					var teraType = set.teraType || species.types[0];
					for (var i = 0; i < types.length; i++) {
						buf += '<option value="' + types[i].name + '"' + (teraType === types[i].name ? ' selected="selected"' : '') + '>' + types[i].name + '</option>';
					}
					buf += '</select>';
				}
				buf += '</div></div>';
			}

			var disguiseEffects = Dex.getAbilityEffects(toID(set.ability || species.abilities[0]));
			var disguiseSupported = disguiseEffects.has('illusion') || disguiseEffects.has('perfectillusion') || species.passives.some(function (id) { var effects = Dex.getPassiveAbilityEffects(id); return effects.has('illusion') || effects.has('perfectillusion'); });
			if (disguiseSupported) {
				var selectedDisguise = Storage.getInitialDisguiseSlot(set, this.curSetList);
				var label = function (target, slot) { return '#' + slot + ' ' + (target.name && target.name !== target.species ? target.name + ' (' + target.species + ')' : target.species); };
				var automatic = '';
				for (var slot = this.curSetList.length; slot > 0; slot--) if (this.curSetList[slot - 1] !== set) { automatic = label(this.curSetList[slot - 1], slot); break; }
				buf += '<div class="formrow"><label class="formlabel" for="initial-disguise">Initial disguise:</label><div><select id="initial-disguise" name="initialdisguise" class="button"><option value="">Auto' + (automatic ? ' — ' + BattleLog.escapeHTML(automatic) : ' — no teammate') + '</option>';
				for (var slot = 1; slot <= this.curSetList.length; slot++) if (this.curSetList[slot - 1] !== set) buf += '<option value="' + slot + '"' + (selectedDisguise === slot ? ' selected' : '') + '>' + BattleLog.escapeHTML(label(this.curSetList[slot - 1], slot)) + '</option>';
				buf += '</select><small class="formnote">First entry only. Unavailable teammate uses Auto; Auto follows battle order.<br />' + (disguiseEffects.has('perfectillusion') ? 'Perfect Illusion copies STAB, eligible ability and passives until revealed.' : 'Illusion changes appearance only; it copies no traits.') + '</small></div></div>';
			}
			buf += '</form>';
			if (species.baseSpecies === 'Furfrou' || customFormNames.length > 1 || (species.cosmeticFormes && species.cosmeticFormes.some(function (name) { return !DexSearch.isHiddenCosmeticPattern(name); }))) {
				buf += species.baseSpecies === 'Furfrou' ? '<button class="altform button">Choose trim (10)</button>' :
					'<button class="altform button">Change sprite</button>';
			}

			this.$chart.html(buf);
		},
		detailsChange: function (e) {
			e.preventDefault();
			e.stopPropagation();
			var set = this.curSet;
			if (!set) return;
			var species = this.curTeam.dex.species.get(set.species);
			var isLetsGo = this.curTeam.format.includes('letsgo');
			var isBDSP = this.curTeam.format.includes('bdsp');
			var isNatDex = this.curTeam.format.includes('nationaldex') || this.curTeam.format.includes('natdex');

			// level
			var level = parseInt(this.$chart.find('input[name=level]').val(), 10);
			if (!level || level > 100 || level < 1) level = 100;
			if (level !== 100 || set.level) set.level = level;

			// happiness
			var happiness = parseInt(this.$chart.find('input[name=happiness]').val(), 10);
			if (isNaN(happiness) || happiness > 255 || happiness < 0) happiness = 255;
			set.happiness = happiness;
			if (set.happiness === 255) delete set.happiness;

			// shiny
			var shiny = (this.$chart.find('input[name=shiny]:checked').val() === 'yes');
			if (shiny) {
				set.shiny = true;
			} else {
				delete set.shiny;
			}

			// dynamax level
			var dynamaxLevel = parseInt(this.$chart.find('input[name=dynamaxlevel]').val(), 10);
			if (isNaN(dynamaxLevel) || dynamaxLevel > 10 || dynamaxLevel < 0) dynamaxLevel = 10;
			set.dynamaxLevel = dynamaxLevel;
			if (set.dynamaxLevel === 10) delete set.dynamaxLevel;

			// gigantamax
			var gmax = (this.$chart.find('input[name=gigantamax]:checked').val() === 'yes');
			if (gmax) {
				set.gigantamax = true;
			} else {
				delete set.gigantamax;
			}

			// gender
			var gender = this.$chart.find('input[name=gender]:checked').val();
			if (gender === 'M' || gender === 'F') {
				set.gender = gender;
			} else {
				delete set.gender;
			}

			// pokeball
			var pokeball = this.$chart.find('select[name=pokeball]').val();
			if (pokeball && this.curTeam.dex.items.get(pokeball).isPokeball) {
				set.pokeball = pokeball;
			} else {
				delete set.pokeball;
			}

			// HP type
			var hpType = this.$chart.find('select[name=hptype]').val();
			if (Dex.types.isName(hpType)) {
				set.hpType = hpType;
			} else {
				delete set.hpType;
			}

			// Tera type
			var teraType = this.$chart.find('select[name=teratype]').val();
			if (Dex.types.isName(teraType) && teraType !== species.types[0]) {
				set.teraType = teraType;
			} else {
				delete set.teraType;
			}

			var initialDisguise = this.$chart.find('select[name=initialdisguise]');
			if (initialDisguise.length) Storage.setInitialDisguise(set, this.curSetList, Number(initialDisguise.val()));

			// update details cell
			var buf = '';
			var GenderChart = {
				'M': 'Male',
				'F': 'Female',
				'N': '&mdash;'
			};
			buf += '<span class="detailcell detailcell-first"><label>Level</label>' + (set.level || 100) + '</span>';
			if (this.curTeam.gen > 1) {
				buf += '<span class="detailcell"><label>Gender</label>' + GenderChart[set.gender || 'N'] + '</span>';
				if (isLetsGo) {
					buf += '<span class="detailcell"><label>Happiness</label>70</span>';
				} else {
					if (this.curTeam.gen < 8 || isNatDex) buf += '<span class="detailcell"><label>Happiness</label>' + (typeof set.happiness === 'number' ? set.happiness : 255) + '</span>';
				}
				buf += '<span class="detailcell"><label>Shiny</label>' + (set.shiny ? 'Yes' : 'No') + '</span>';
				if (!isLetsGo && (this.curTeam.gen < 8 || isNatDex)) buf += '<span class="detailcell"><label>HP Type</label>' + (set.hpType || 'Dark') + '</span>';
				if (species.canGigantamax || species.forme === 'Gmax') buf += '<span class="detailcell"><label>Gmax</label>' + (set.gigantamax || species.forme === 'Gmax' ? 'Yes' : 'No') + '</span>';
			}
			if (this.curTeam.gen === 9) {
				buf += '<span class="detailcell"><label>Tera Type</label>' + (species.forceTeraType || set.teraType || species.types[0]) + '</span>';
			}
			this.$('button[name=details]').html(buf);

			this.save();
			this.updatePokemonSprite();
		},
		altForm: function (e) {
			var set = this.curSet;
			var i = 0;
			if (!set) {
				i = +$(e.currentTarget).closest('li').attr('value');
				set = this.curSetList[i];
			}
			app.addPopup(AltFormPopup, {curSet: set, index: i, room: this});
		},

		/*********************************************************
		 * Set charts
		 *********************************************************/

		chartTypes: {
			pokemon: 'pokemon',
			item: 'item',
			ability: 'ability',
			move1: 'move',
			move2: 'move',
			move3: 'move',
			move4: 'move',
			stats: 'stats',
			details: 'details'
		},
		chartClick: function (e) {
			if ($(e.target).closest('.pokemon-passive-badge').length) return;
			if (this.search.addFilter(e.currentTarget)) {
				var curChart = this.$('input[name=' + this.curChartName + ']');
				// if we were searching for the filter, remove it
				if (this.search.q) curChart.val('');
				this.focusChartInput(this.curChartName, true);
				this.search.find('');
				return;
			}
			var entry = $(e.currentTarget).data('entry');
			var val = entry.slice(entry.indexOf("|") + 1);
			if (this.curChartType === 'move' && e.currentTarget.className === 'cur') {
				// clicked a move, remove it if we already have it
				var moves = [];
				for (var i = 0; i < this.curSet.moves.length; i++) {
					var curVal = this.curSet.moves[i];
					if (curVal === val) {
						this.unChooseMove(curVal);
						delete this.search.cur[toID(val)];
					} else if (curVal) {
						moves.push(curVal);
					}
				}
				if (moves.length < this.curSet.moves.length) {
					this.$('input[name=move1]').val(moves[0] || '');
					this.$('input[name=move2]').val(moves[1] || '');
					this.$('input[name=move3]').val(moves[2] || '');
					this.$('input[name=move4]').val(moves[3] || '');
					this.focusChartInput('move' + Math.min(moves.length + 1, 4), false);
					this.curSet.moves = moves;
					this.search.find('');
					return;
				}
			}
			this.chartSet(val, true);
		},
		chartKeydown: function (e) {
			var modifier = (e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || e.cmdKey);
			if (e.keyCode === 13 || (e.keyCode === 9 && !modifier)) { // enter/tab
				if (!(this.curChartType in this.searchChartTypes)) return;
				this.updateChart();
				var $firstResult = this.$chart.find('a.hover');
				e.stopPropagation();
				e.preventDefault();
				if (!$firstResult.length) {
					this.chartChange(e, true);
					return;
				}

				if (this.search.addFilter($firstResult[0])) {
					$(e.currentTarget).val('').select();
					this.search.find('');
					return;
				}
				var entry = $firstResult.data('entry');
				var val = entry.slice(entry.indexOf("|") + 1);
				this.chartSet(val, true);
				return;
			} else if (e.keyCode === 38) { // up
				e.preventDefault();
				e.stopPropagation();
				var $active = this.$chart.find('a.hover');
				if (!$active.length) return this.$chart.find('a').first().addClass('hover');
				var $li = $active.parent().prev();
				while ($li[0] && $li[0].firstChild.tagName !== 'A') $li = $li.prev();
				if ($li[0] && $li.children()[0]) {
					$active.removeClass('hover');
					$active = $li.children();
					$active.addClass('hover');
				}
			} else if (e.keyCode === 40) { // down
				e.preventDefault();
				e.stopPropagation();
				var $active = this.$chart.find('a.hover');
				if (!$active.length) return this.$chart.find('a').first().addClass('hover');
				if (!$active.parent().nextAll('li.result').length) this.search.updateScroll(true);
				var $li = $active.parent().next();
				while ($li[0] && $li[0].firstChild.tagName !== 'A') $li = $li.next();
				if ($li[0] && $li.children()[0]) {
					$active.removeClass('hover');
					$active = $li.children();
					$active.addClass('hover');
				}
			} else if (e.keyCode === 27 || e.keyCode === 8) { // esc, backspace
				if (!e.currentTarget.value && this.search.removeFilter()) {
					this.search.find('');
					return;
				}
			} else if (e.keyCode === 188) {
				var $firstResult = this.$chart.find('a').first();
				if (!this.search.q) return;
				if (this.search.addFilter($firstResult[0])) {
					e.preventDefault();
					e.stopPropagation();
					$(e.currentTarget).val('').select();
					this.search.find('');
					return;
				}
			}
		},
		chartKeyup: function () {
			this.updateChart();
		},
		chartFocus: function (e) {
			var $target = $(e.currentTarget);
			var name = e.currentTarget.name;
			var type = this.chartTypes[name];
			var wasIncomplete = false;
			if ($target.hasClass('incomplete')) {
				wasIncomplete = true;
				$target.removeClass('incomplete');
			}

			if (this.curChartName === name) return;

			if (!this.curSet) {
				var i = +$target.closest('li').prop('value');
				this.curSet = this.curSetList[i];
				this.curSetLoc = i;
				this.update();
				if (type === 'stats' || type === 'details') {
					this.$('button[name=' + name + ']').click();
				} else {
					this.focusChartInput(name, true);
				}
				return;
			}

			this.curChartName = name;
			this.curChartType = type;
			this.updateChart(false, wasIncomplete);
		},
		chartChange: function (e, selectNext) {
			// Inspecting help must not commit the pending species query on blur.
			if (e.relatedTarget && $(e.relatedTarget).closest('.pokemon-passive-badge, .utilichart .sortcol, .utilichart .filter, .utilichart .more button').length) return;
			var name = e.currentTarget.name;
			if (this.curChartName !== name) return;
			var id = toID(e.currentTarget.value);
			if (id in BattleAliases) id = toID(BattleAliases[id]);
			var val = '';
			var format = this.curTeam.format;
			switch (name) {
			case 'pokemon':
				val = (id in BattlePokedex ? this.curTeam.dex.species.get(e.currentTarget.value).name : '');
				break;
			case 'ability':
				if (id in BattleItems && format && format.endsWith("dualwielding")) {
					val = BattleItems[id].name;
				} else if (id in BattleMovedex && format && format.endsWith("trademarked")) {
					val = BattleMovedex[id].name;
				} else {
					val = (id in BattleAbilities ? BattleAbilities[id].name : '');
				}
				break;
			case 'item':
				if (id in BattleMovedex && format && format.endsWith("fortemons")) {
					val = BattleMovedex[id].name;
				} else if (id in BattleAbilities && format && format.endsWith("multibility")) {
					val = BattleAbilities[id].name;
				} else {
					val = (id in BattleItems ? BattleItems[id].name : '');
				}
				break;
			case 'move1': case 'move2': case 'move3': case 'move4':
				val = (id in BattleMovedex ? BattleMovedex[id].name : '');
				break;
			}
			if (!val) {
				if (name === 'pokemon' || name === 'ability' || id) {
					$(e.currentTarget).addClass('incomplete');
					return;
				}
			}
			this.chartSet(val, selectNext);
		},
		searchChange: function (e) {
			this.curSearchVal = e.currentTarget.value;
			this.filterTeamList();
		},
		chartSetCustom: function (val) {
			val = toID(val);
			if (val === 'cathy') {
				var set = this.curSet;
				set.name = "Cathy";
				set.species = 'Trevenant';
				delete set.level;
				var baseFormat = this.curTeam.format;
				if (baseFormat.substr(0, 3) === 'gen') baseFormat = baseFormat.substr(4);
				if (baseFormat.substr(0, 4) === 'bdsp') baseFormat = baseFormat.substr(4);
				if (baseFormat.substr(0, 8) === 'pokebank') baseFormat = baseFormat.substr(8);
				if (baseFormat.substr(0, 6) === 'natdex') baseFormat = baseFormat.substr(6);
				if (baseFormat.substr(0, 11) === 'nationaldex') baseFormat = baseFormat.substr(11);
				if (baseFormat.substr(-5) === 'draft') baseFormat = baseFormat.substr(0, baseFormat.length - 5);
				if (!baseFormat) baseFormat = 'ou';
				if (this.curTeam && this.curTeam.format) {
					if (baseFormat === 'battlespotsingles' || baseFormat === 'battlespotdoubles' || baseFormat.substr(0, 3) === 'vgc' ||
						baseFormat === 'battlefestivaldoubles') {
						set.level = 50;
					}
					if (baseFormat.startsWith('lc') || baseFormat.endsWith('lc')) set.level = 5;
				}
				set.gender = 'F';
				if (set.happiness) delete set.happiness;
				if (set.shiny) delete set.shiny;
				if (set.dynamaxLevel) delete set.dynamaxLevel;
				if (set.gigantamax) delete set.gigantamax;
				set.item = 'Starf Berry';
				set.ability = 'Harvest';
				set.moves = ['Substitute', 'Horn Leech', 'Earthquake', 'Phantom Force'];
				set.evs = {hp: 36, atk: 252, def: 0, spa: 0, spd: 0, spe: 220};
				set.ivs = {};
				set.nature = 'Jolly';
				this.updateSetTop();
				this.$(!this.$('input[name=item]').length ? (this.$('input[name=ability]').length ? 'input[name=ability]' : 'input[name=move1]') : 'input[name=item]').select();
				return true;
			}
			if (val === 'citizensnips' || val === 'snips') {
				var set = this.curSet;
				set.name = "citizen snips";
				set.species = 'Drapion';
				delete set.level;
				var baseFormat = this.curTeam.format;
				if (baseFormat.substr(0, 3) === 'gen') baseFormat = baseFormat.substr(4);
				if (baseFormat.substr(0, 4) === 'bdsp') baseFormat = baseFormat.substr(4);
				if (baseFormat.substr(0, 8) === 'pokebank') baseFormat = baseFormat.substr(8);
				if (baseFormat.substr(0, 6) === 'natdex') baseFormat = baseFormat.substr(6);
				if (baseFormat.substr(0, 11) === 'nationaldex') baseFormat = baseFormat.substr(11);
				if (baseFormat.substr(-5) === 'draft') baseFormat = baseFormat.substr(0, baseFormat.length - 5);
				if (!baseFormat) baseFormat = 'ou';
				if (this.curTeam && this.curTeam.format) {
					if (baseFormat === 'battlespotsingles' || baseFormat === 'battlespotdoubles' || baseFormat.substr(0, 3) === 'vgc' ||
						baseFormat === 'battlefestivaldoubles') {
						set.level = 50;
					}
					if (baseFormat.startsWith('lc') || baseFormat.endsWith('lc')) set.level = 5;
				}
				if (set.happiness) delete set.happiness;
				if (set.shiny) delete set.shiny;
				if (set.dynamaxLevel) delete set.dynamaxLevel;
				if (set.gigantamax) delete set.gigantamax;
				set.item = 'Leftovers';
				set.ability = 'Battle Armor';
				set.moves = ['Acupressure', 'Knock Off', 'Rest', 'Sleep Talk'];
				set.evs = {hp: 248, atk: 0, def: 96, spa: 0, spd: 108, spe: 56};
				set.ivs = {};
				set.nature = 'Impish';
				this.updateSetTop();
				this.$(!this.$('input[name=item]').length ? (this.$('input[name=ability]').length ? 'input[name=ability]' : 'input[name=move1]') : 'input[name=item]').select();
				return true;
			}
		},
		updateMoveHint: function (input) {
			$(input).next('.mega-move-hint').text(Dex.getMegaMoveHint(input.value, this.curSet, this.curTeam.dex));
		},
		chartSet: function (val, selectNext) {
			var inputName = this.curChartName;
			var input = this.$('input[name=' + inputName + ']');
			if (this.chartSetCustom(input.val())) return;
			input.val(val).removeClass('incomplete');
			switch (inputName) {
			case 'pokemon':
				this.setPokemon(val, selectNext);
				break;
			case 'item':
				var itemChanged = toID(this.curSet.item) !== toID(val);
				this.curSet.item = val;
				if (itemChanged && Dex.getStoneMoveOptions(this.curSet, this.curTeam.dex).length && !this.curSet.moves.some(Boolean)) {
					DexSearch.equipNewSetMegaMove(this.curSet, this.curTeam.format || 'gen9', this.curTeam.dex);
					this.$('input[name=move1]').val(this.curSet.moves[0] || '');
				}
				this.updatePokemonSprite();
				if (selectNext) this.focusChartInput(this.$('input[name=ability]').length ? 'ability' : 'move1', true);
				break;
			case 'ability':
				var previousSpecies = this.curSet.species;
				var previousStance = Dex.getStanceMoveRoute(previousSpecies, this.curSet.ability);
				this.curSet.ability = val;
				this.curSet.species = Dex.getRegionalAbilityForm(this.curSet, this.curTeam.dex);
				var nextStance = Dex.getStanceMoveRoute(this.curSet.species, val);
				if (nextStance && !this.curSet.moves.some(Boolean)) {
					DexSearch.equipNewSetMegaMove(this.curSet, this.curTeam.format || 'gen9', this.curTeam.dex);
					this.$('input[name=move1]').val(this.curSet.moves[0] || '');
				}
				if (this.curSet.species !== previousSpecies) {
					var regionalScroll = this.$el.scrollTop();
					if (this.curSet.name === previousSpecies) this.curSet.name = this.curSet.species;
					this.updateSetTop();
					this.updateChart();
					this.$el.scrollTop(regionalScroll);
				} else this.updatePokemonSprite();
				if (selectNext) this.focusChartInput('move1', true);
				break;
			case 'move1':
				this.unChooseMove(this.curSet.moves[0]);
				this.curSet.moves[0] = val;
				this.chooseMove(val);
				if (selectNext) this.focusChartInput('move2', true);
				break;
			case 'move2':
				if (!this.curSet.moves[0]) this.curSet.moves[0] = '';
				this.unChooseMove(this.curSet.moves[1]);
				this.curSet.moves[1] = val;
				this.chooseMove(val);
				if (selectNext) this.focusChartInput('move3', true);
				break;
			case 'move3':
				if (!this.curSet.moves[0]) this.curSet.moves[0] = '';
				if (!this.curSet.moves[1]) this.curSet.moves[1] = '';
				this.unChooseMove(this.curSet.moves[2]);
				this.curSet.moves[2] = val;
				this.chooseMove(val);
				if (selectNext) this.focusChartInput('move4', true);
				break;
			case 'move4':
				if (!this.curSet.moves[0]) this.curSet.moves[0] = '';
				if (!this.curSet.moves[1]) this.curSet.moves[1] = '';
				if (!this.curSet.moves[2]) this.curSet.moves[2] = '';
				this.unChooseMove(this.curSet.moves[3]);
				this.curSet.moves[3] = val;
				this.chooseMove(val);
				break;
			}
			var stanceChanged = inputName === 'ability' && previousStance !== nextStance;
			if (inputName === 'item' || stanceChanged) {
				var room = this;
				this.$('.setcol-moves input').each(function () { room.updateMoveHint(this); });
			} else if (/^move[1-4]$/.test(inputName)) {
				this.updateMoveHint(input[0]);
			}
			if (inputName === 'item' || stanceChanged || /^move[1-4]$/.test(inputName)) {
				var effects = this.renderMegaMoveEffect(this.curSet);
				var panel = this.$('.mega-move-details').prop('hidden', !effects);
				if (!effects) panel.prop('open', false);
				var moveGroup = Dex.getStanceMoveRoute(this.curSet.species, this.curSet.ability) ? 'ability move' : 'Mega moves';
				panel.find('.mega-show').text('Show ' + moveGroup);
				panel.find('.mega-hide').text('Hide ' + moveGroup);
				panel.find('.mega-move-effect').html(effects);
			}
			this.save();
		},
		unChooseMove: function (moveName) {
			var set = this.curSet;
			if (!moveName || !set || this.curTeam.format === 'gen7hiddentype') return;
			if (moveName.substr(0, 13) === 'Hidden Power ') {
				if (set.ivs) {
					for (var i in set.ivs) {
						if (set.ivs[i] === 30) set.ivs[i] = 31;
						if (set.ivs[i] <= 3) set.ivs[i] = 0;
					}
				}
			}
			var resetSpeed = false;
			if (moveName === 'Gyro Ball') {
				resetSpeed = true;
			}
			this.chooseMove('', resetSpeed);
		},
		canHyperTrain: function (set) {
			if (this.curTeam.gen < 7 || this.curTeam.format === 'gen7hiddentype') return false;
			var format = this.curTeam.format;
			if (!set.level || set.level === 100) return true;
			if (format.substr(0, 3) === 'gen') format = format.substr(4);
			if (format.substr(0, 10) === 'battlespot' || format.substr(0, 3) === 'vgc' || format === 'ultrasinnohclassic') {
				if (set.level === 50) return true;
			}
			return false;
		},
		chooseMove: function (moveName, resetSpeed) {
			var set = this.curSet;
			if (!set) return;
			var gen = this.curTeam.gen;

			var minSpe;
			if (resetSpeed) minSpe = false;
			if (moveName.substr(0, 13) === 'Hidden Power ') {
				if (!this.canHyperTrain(set)) {
					var hpType = moveName.substr(13);

					set.ivs = {hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31};
					if (this.curTeam.gen > 2) {
						var HPivs = this.curTeam.dex.types.get(hpType).HPivs;
						for (var i in HPivs) {
							set.ivs[i] = HPivs[i];
						}
					} else {
						var HPdvs = this.curTeam.dex.types.get(hpType).HPdvs;
						for (var i in HPdvs) {
							set.ivs[i] = HPdvs[i] * 2;
						}
						var atkDV = Math.floor(set.ivs.atk / 2);
						var defDV = Math.floor(set.ivs.def / 2);
						var speDV = Math.floor(set.ivs.spe / 2);
						var spcDV = Math.floor(set.ivs.spa / 2);
						var expectedHpDV = (atkDV % 2) * 8 + (defDV % 2) * 4 + (speDV % 2) * 2 + (spcDV % 2);
						set.ivs.hp = expectedHpDV * 2;
						if (set.ivs.hp === 30) set.ivs.hp = 31;
					}
				}
			} else if (moveName === 'Return') {
				this.curSet.happiness = 255;
			} else if (moveName === 'Frustration') {
				this.curSet.happiness = 0;
			} else if (moveName === 'Gyro Ball') {
				minSpe = true;
			}

			// only available through an event with 31 Spe IVs
			if (set.species.startsWith('Terapagos')) minSpe = false;

			if (this.curTeam.format === 'gen7hiddentype') return;

			var minAtk = true;
			// only available through an event with 31 Atk IVs
			if (set.ability === 'Battle Bond' || ['Koraidon', 'Miraidon'].includes(set.species)) minAtk = false;
			var hpModulo = (this.curTeam.gen >= 6 ? 2 : 4);
			var hasHiddenPower = false;
			var moves = set.moves;
			for (var i = 0; i < moves.length; ++i) {
				if (!moves[i]) continue;
				if (moves[i].substr(0, 13) === 'Hidden Power ') hasHiddenPower = true;
				var move = this.curTeam.dex.moves.get(moves[i]);
				if (move.id === 'transform') {
					hasHiddenPower = true; // A Pokemon with Transform can copy another Pokemon that knows Hidden Power

					var hasMoveBesidesTransform = false;
					for (var j = 0; j < moves.length; ++j) {
						if (j !== i && moves[j]) {
							hasMoveBesidesTransform = true;
							break;
						}
					}
					if (!hasMoveBesidesTransform) minAtk = false;
				} else if (move.category === 'Physical' && !move.damage && !move.ohko &&
					!['foulplay', 'endeavor', 'counter', 'bodypress', 'seismictoss', 'bide', 'metalburst', 'superfang'].includes(move.id) && !(this.curTeam.gen < 8 && move.id === 'rapidspin')) {
					minAtk = false;
				} else if (['metronome', 'assist', 'copycat', 'mefirst', 'photongeyser', 'shellsidearm'].includes(move.id) || (this.curTeam.gen === 5 && move.id === 'naturepower')) {
					minAtk = false;
				}
				if (minSpe === false && moveName === 'Gyro Ball') {
					minSpe = undefined;
				}
			}

			if (!set.ivs) {
				if (minSpe === undefined && (!minAtk || gen < 3)) return;
				set.ivs = {};
			}
			if (!set.ivs['spe'] && set.ivs['spe'] !== 0) set.ivs['spe'] = 31;
			if (minSpe) {
				// min Spe
				set.ivs['spe'] = (hasHiddenPower ? set.ivs['spe'] % hpModulo : 0);
			} else if (minSpe === false) {
				// max Spe
				set.ivs['spe'] = (hasHiddenPower ? 30 + (set.ivs['spe'] % 2) : 31);
			}
			if (gen < 3) return;
			if (!set.ivs['atk'] && set.ivs['atk'] !== 0) set.ivs['atk'] = 31;
			if (minAtk) {
				// min Atk
				if (['Gouging Fire', 'Iron Boulder', 'Iron Crown', 'Raging Bolt'].includes(set.species)) {
					// only available with 20 Atk IVs
					set.ivs['atk'] = 20;
				} else if (set.species.startsWith('Terapagos')) {
					// only available with 15 Atk IVs
					set.ivs['atk'] = 15;
				} else {
					set.ivs['atk'] = (hasHiddenPower ? set.ivs['atk'] % hpModulo : 0);
				}
			} else {
				// max Atk
				set.ivs['atk'] = (hasHiddenPower ? 30 + (set.ivs['atk'] % 2) : 31);
			}
		},
		setPokemon: function (val, selectNext) {
			var set = this.curSet;
			var newMember = !set.species && !(set.moves || []).some(Boolean);
			var species = this.curTeam.dex.species.get(val);
			if (!species.exists || set.species === species.name) {
				if (selectNext) this.$('input[name=item]').select();
				return;
			}

			set.name = "";
			set.species = val;
			if (set.level) delete set.level;
			if (this.curTeam && this.curTeam.format) {
				var baseFormat = this.curTeam.format;
				var format = window.BattleFormats && window.BattleFormats[baseFormat];
				if (baseFormat.substr(0, 3) === 'gen') baseFormat = baseFormat.substr(4);
				if (baseFormat.substr(0, 4) === 'bdsp') baseFormat = baseFormat.substr(4);
				if (baseFormat.substr(0, 8) === 'pokebank') baseFormat = baseFormat.substr(8);
				if (baseFormat.substr(0, 6) === 'natdex') baseFormat = baseFormat.substr(6);
				if (baseFormat.substr(0, 11) === 'nationaldex') baseFormat = baseFormat.substr(11);
				if (baseFormat.substr(-5) === 'draft') baseFormat = baseFormat.substr(0, baseFormat.length - 5);
				if (!baseFormat) baseFormat = 'ou';
				if (this.curTeam && this.curTeam.format) {
					if (baseFormat.substr(0, 10) === 'battlespot' && baseFormat.substr(0, 19) !== 'battlespotspecial13' ||
						baseFormat.substr(0, 3) === 'vgc' || baseFormat.substr(0, 14) === 'battlefestival') set.level = 50;
					if (baseFormat.startsWith('lc') || baseFormat.endsWith('lc')) set.level = 5;
					if (baseFormat.substr(0, 19) === 'battlespotspecial17') set.level = 1;
					if (format && format.teambuilderLevel) {
						set.level = format.teambuilderLevel;
					}
				}
			}
			if (set.gender) delete set.gender;
			if (species.gender && species.gender !== 'N') set.gender = species.gender;
			if (set.happiness) delete set.happiness;
			if (set.shiny) delete set.shiny;
			if (set.dynamaxLevel) delete set.dynamaxLevel;
			if (set.gigantamax) delete set.gigantamax;
			if (set.teraType) delete set.teraType;
			if (!(this.curTeam.format.includes('hackmons') || this.curTeam.format.endsWith('bh')) &&
				(species.requiredItems.length === 1 || species.id === 'garchompmegaz')) {
				set.item = species.requiredItems[0];
			} else {
				set.item = '';
			}
			applySilvallyVariant(set, species);
			set.ability = species.abilities['0'];

			set.moves = [];
			if (newMember) DexSearch.equipNewSetMegaMove(set, this.curTeam.format || 'gen9', this.curTeam.dex);
			set.evs = {};
			set.ivs = {};
			set.nature = '';
			this.updateSetTop();
			if (selectNext) this.$(set.item || !this.$('input[name=item]').length ? (this.$('input[name=ability]').length ? 'input[name=ability]' : 'input[name=move1]') : 'input[name=item]').select();
		},

		/*********************************************************
		 * Utility functions
		 *********************************************************/

		// Stat calculator

		getStat: function (stat, set, evOverride, natureOverride) {
			var supportsEVs = !this.curTeam.format.includes('letsgo');
			var supportsAVs = !supportsEVs;
			if (!set) set = this.curSet;
			if (!set) return 0;

			if (!set.ivs) set.ivs = {
				hp: 31,
				atk: 31,
				def: 31,
				spa: 31,
				spd: 31,
				spe: 31
			};
			if (!set.evs) set.evs = {};

			// do this after setting set.evs because it's assumed to exist
			// after getStat is run
			var species = Dex.getAbilityFormPreview(set, this.curTeam.dex).species;
			if (!species.exists) return 0;

			if (!set.level) set.level = 100;
			if (typeof set.ivs[stat] === 'undefined') set.ivs[stat] = 31;

			var baseStat = Dex.getAbilityFormPreview(set, this.curTeam.dex).baseStats[stat];
			var iv = (set.ivs[stat] || 0);
			if (this.curTeam.gen <= 2) iv &= 30;
			var ev = set.evs[stat];
			if (evOverride !== undefined) ev = evOverride;
			if (ev === undefined) ev = (this.curTeam.gen > 2 ? 0 : 252);

			if (stat === 'hp') {
				if (baseStat === 1) return 1;
				if (!supportsEVs) return Math.floor(Math.floor(2 * baseStat + iv + 100) * set.level / 100 + 10) + (supportsAVs ? ev : 0);
				return Math.floor(Math.floor(2 * baseStat + iv + Math.floor(ev / 4) + 100) * set.level / 100 + 10);
			}
			var val = Math.floor(Math.floor(2 * baseStat + iv + Math.floor(ev / 4)) * set.level / 100 + 5);
			if (!supportsEVs) {
				val = Math.floor(Math.floor(2 * baseStat + iv) * set.level / 100 + 5);
			}
			if (natureOverride) {
				val *= natureOverride;
			} else if (BattleNatures[set.nature] && BattleNatures[set.nature].plus === stat) {
				val *= 1.1;
			} else if (BattleNatures[set.nature] && BattleNatures[set.nature].minus === stat) {
				val *= 0.9;
			}
			if (!supportsEVs) {
				var friendshipValue = Math.floor((70 / 255 / 10 + 1) * 100);
				val = Math.floor(val) * friendshipValue / 100 + (supportsAVs ? ev : 0);
			}
			return Math.floor(val);
		},

		// initialization

		getGen: function (format) {
			format = '' + format;
			if (!format) return 7;
			if (format.substr(0, 3) !== 'gen') return 6;
			return parseInt(format.substr(3, 1), 10) || 6;
		}
	});

	var MoveSetPopup = exports.MoveSetPopup = Popup.extend({
		initialize: function (data) {
			var buf = '<ul class="popupmenu">';
			this.i = data.i;
			this.team = data.team;
			for (var i = 0; i < data.team.length; i++) {
				var set = data.team[i];
				if (i !== data.i && i !== data.i + 1) {
					buf += '<li><button name="moveHere" value="' + i + '" class="option"><i class="fa fa-arrow-right"></i> Move here</button></li>';
				}
				buf += '<li' + (i === data.i ? ' style="opacity:.3"' : ' style="opacity:.6"') + '><span class="picon" style="display:inline-block;vertical-align:middle;' + Dex.getPokemonIcon(Dex.getAbilityFormPreviewSet(set)) + '"></span> ' + BattleLog.escapeHTML(set.name || set.species) + '</li>';
			}
			if (i !== data.i && i !== data.i + 1) {
				buf += '<li><button name="moveHere" value="' + i + '" class="option"><i class="fa fa-arrow-right"></i> Move here</button></li>';
			}
			buf += '</ul>';
			this.$el.html(buf);
		},
		moveHere: function (i) {
			this.close();
			i = +i;

			var movedSet = this.team.splice(this.i, 1)[0];

			if (i > this.i) i--;
			this.team.splice(i, 0, movedSet);

			app.rooms['teambuilder'].save();
			if (app.rooms['teambuilder'].curSet) {
				app.rooms['teambuilder'].curSetLoc = i;
				app.rooms['teambuilder'].update();
				app.rooms['teambuilder'].updateChart();
			} else {
				app.rooms['teambuilder'].update();
			}
		}
	});

	var DeleteFolderPopup = this.DeleteFolderPopup = Popup.extend({
		type: 'semimodal',
		initialize: function (data) {
			this.room = data.room;
			this.folder = data.folder;
			var buf = '<form><p>Remove "' + data.folder.slice(0, -1) + '"?</p><p><label><input type="checkbox" name="addname" /> Add "' + BattleLog.escapeHTML(this.folder.slice(0, -1)) + '" before team names</label></p>';
			buf += '<p><button type="submit"><strong>Remove (keep teams)</strong></button> <!--button name="removeDelete"><strong>Remove (delete teams)</strong></button--> <button type="button" name="close" class="autofocus">Cancel</button></p></form>';
			this.$el.html(buf);
		},
		submit: function (data) {
			this.room.deleteFolder(this.folder, !!this.$('input[name=addname]')[0].checked);
			this.close();
		}
	});
	function applySilvallyVariant(set, species) {
		if (species.baseSpecies !== 'Silvally' && species.id !== 'silvally') return;
		set.shiny = true;
		var type = species.types[0];
		if (type !== 'Normal') {
			set.item = species.requiredItems && species.requiredItems[0] || type + ' Memory';
		} else if (/memory$/i.test(set.item || '')) {
			set.item = '';
		}
	}
	var AltFormPopup = this.AltFormPopup = Popup.extend({
		type: 'semimodal',
		initialize: function (data) {
			this.room = data.room;
			this.curSet = data.curSet;
			this.chartIndex = data.index;
			if (window.ensureCustomSpecies) window.ensureCustomSpecies();
			var species = this.room.curTeam.dex.species.get(this.curSet.species);
			var customFormNames = window.getCustomCosmeticFormes ? window.getCustomCosmeticFormes(species) : [];
			var trims = species.baseSpecies === 'Furfrou';
			var furfrou = trims && this.room.curTeam.dex.species.get('Furfrou');
			var formNames = trims ? (furfrou.formeOrder || ['Furfrou'].concat(furfrou.otherFormes || [])) :
				customFormNames.length > 1 ? customFormNames :
					[species.baseSpecies].concat(species.cosmeticFormes || []);
			var forms = [];
			var seenForms = {};
			for (var formIndex = 0; formIndex < formNames.length; formIndex++) {
				var formSpecies = this.room.curTeam.dex.species.get(formNames[formIndex]);
				var isListedCustomForm = customFormNames.some(function (formName) {
					return toID(formName) === formSpecies.id;
				});
				if ((!formSpecies.exists && !isListedCustomForm) || seenForms[formSpecies.id] || DexSearch.isHiddenCosmeticPattern(formSpecies.id)) continue;
				seenForms[formSpecies.id] = true;
				forms.push(formSpecies);
			}
			var spriteSize = 96;
			var spriteDim = 'width: 96px; height: 96px;';

			var gen = Math.max(this.room.curTeam.gen, species.gen);
			if (gen > 5 && !Dex.prefs('bwgfx')) {
				spriteSize = 120;
				spriteDim = 'width: 120px; height: 120px;';
			}

			var buf = '';
			buf += (trims ? '<p>Choose a trim to change type and abilities. ' : '<p>Pick a variant or ') + '<button name="close" class="button">Cancel</button></p>';
			buf += trims ? '<div class="formlist furfrou-trims">' : '<div class="formlist">';

			var formCount = forms.length;
			for (var i = 0; i < formCount; i++) {
				var formSpecies = forms[i];
				var spriteStyle = Dex.getTeambuilderSprite({
					species: formSpecies.name,
					shiny: this.curSet.shiny,
					gender: this.curSet.gender,
				}, gen);
				buf += '<button name="setForm" value="' + BattleLog.escapeHTML(formSpecies.name) + '" style="';
				buf += spriteStyle + '; ' + spriteDim + '" title="' + BattleLog.escapeHTML(formSpecies.name) + '" class="option';
				buf += (formSpecies.id === species.id ? ' cur' : '') + '">';
				if (trims) {
					buf += '<span>' + BattleLog.escapeHTML(formSpecies.forme || 'Natural') +
						'<small>' + BattleLog.escapeHTML(formSpecies.types.join(' / ')) + '</small></span>';
				}
				buf += '</button>';
			}
			buf += '<div style="clear:both"></div>';
			buf += '</div>';

			this.$el.html(buf).css({'max-width': (4 + spriteSize) * 7});
		},
		setForm: function (speciesName) {
			if (window.ensureCustomSpecies) window.ensureCustomSpecies();
			var species = this.room.curTeam.dex.species.get(speciesName);
			var currentSpecies = this.room.curTeam.dex.species.get(this.curSet.species);
			var customFormNames = window.getCustomCosmeticFormes ? window.getCustomCosmeticFormes(currentSpecies) : [];
			var isListedCustomForm = customFormNames.some(function (formName) {
				return toID(formName) === species.id;
			});
			if ((!species.exists && !isListedCustomForm) || Dex.isSpeciesHidden(species.id)) return;
			var currentAbilitySlot = Object.keys(currentSpecies.abilities || {}).find(function (slot) {
				return toID(currentSpecies.abilities[slot]) === toID(this.curSet.ability);
			}, this);
			this.curSet.species = species.name;
			applySilvallyVariant(this.curSet, species);
			if (species.abilities) {
				this.curSet.ability = species.abilities[currentAbilitySlot || '0'] || species.abilities['0'];
			}
			this.close();
			// Re-render the set so form typing, abilities, stats, and sprites all
			// reflect the selected profile instead of updating only the artwork.
			this.room.update();
			this.room.$('input[name=pokemon]').eq(this.chartIndex).val(this.curSet.species);
			this.room.curTeam.team = Storage.packTeam(this.room.curSetList);
			Storage.saveTeam(this.room.curTeam);
		}
	});

})(window, jQuery);

// BEGIN LOCAL TEAMBUILDER TOOLS
(function (exports, $) {
	'use strict';
	var T = exports.TeambuilderTools = {};
	T.clone = function (value) { return JSON.parse(JSON.stringify(value)); };
	T.id = function (value) { return String(value || '').toLowerCase().replace(/[^a-z0-9]/g, ''); };
	T.uid = function () { return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); };
	T.empty = function () { return {version: 1, builds: [], nicknames: [], selectedNickname: '', autoNickname: false}; };
	T.cleanSet = function (set) {
		if (!set || typeof set.species !== 'string' || !set.species.trim()) throw new Error('A build needs a species.');
		var result = {};
		['name', 'species', 'item', 'ability', 'moves', 'nature', 'gender', 'evs', 'ivs', 'shiny', 'level', 'happiness', 'hpType', 'pokeball', 'gigantamax', 'dynamaxLevel', 'teraType'].forEach(function (key) {
			if (set[key] !== undefined) result[key] = T.clone(set[key]);
		});
		if (result.moves && (!Array.isArray(result.moves) || result.moves.some(function (m) { return typeof m !== 'string'; }))) throw new Error('Invalid move list.');
		for (var key of ['evs', 'ivs']) {
			if (result[key] && (typeof result[key] !== 'object' || Array.isArray(result[key]))) throw new Error('Invalid stat spread.');
		}
		return result;
	};
	T.parse = function (text) {
		var data = JSON.parse(text);
		if (data.version !== 1 || !Array.isArray(data.builds) || !Array.isArray(data.nicknames)) throw new Error('Expected a version 1 build/nickname library.');
		var result = T.empty();
		result.builds = data.builds.map(function (b) {
			if (typeof b.name !== 'string' || !b.name.trim()) throw new Error('A build needs a name.');
			return {id: T.uid(), name: b.name.trim().slice(0, 80), format: String(b.format || ''), set: T.cleanSet(b.set)};
		});
		result.nicknames = data.nicknames.map(function (p) {
			if (typeof p.name !== 'string' || !p.name.trim() || !p.entries || typeof p.entries !== 'object' || Array.isArray(p.entries)) throw new Error('Invalid nickname profile.');
			var entries = {};
			Object.keys(p.entries).forEach(function (species) {
				var id = T.id(species), nickname = p.entries[species];
				if (!id || typeof nickname !== 'string' || !nickname.trim() || /[\x00-\x1f|\[\]]/.test(nickname)) throw new Error('Invalid nickname mapping.');
				if (entries[id]) throw new Error('Duplicate species mapping: ' + species);
				entries[id] = nickname.trim().slice(0, 24);
			});
			var genderEntries = {};
			Object.keys(p.genderEntries || {}).forEach(function (id) {
				var species = Dex.species.get(id);
				if (!species.exists) throw new Error('Invalid gender nickname species.');
				genderEntries[species.id] = {};
				Object.keys(p.genderEntries[id]).forEach(function (gender) {
					var value = p.genderEntries[id][gender];
					if (!['M', 'F', 'N'].includes(gender) || typeof value !== 'string' || !value.trim() || Array.from(value).length > 24 || /[\x00-\x1f|\[\]]/.test(value)) throw new Error('Invalid gender nickname.');
					genderEntries[species.id][gender] = value.trim();
				});
			});
			return {id: T.uid(), name: p.name.trim().slice(0, 80), entries: entries, fallback: !!p.fallback, shiny: ['yes', 'no'].includes(p.shiny) ? p.shiny : '', gendered: !!p.gendered, genderEntries: genderEntries};
		});
		return result;
	};
	T.nickname = function (set, profile, dex) {
		if (!profile) return '';
		var species = dex.species.get(set.species), gender = set.gender || species.gender;
		var find = function (id) {
			return (profile.gendered && gender && profile.genderEntries && profile.genderEntries[id] && profile.genderEntries[id][gender]) || profile.entries[id] || '';
		};
		return find(T.id(set.species)) || (profile.fallback ? find(T.id(species.baseSpecies)) : '') || '';
	};
	T.applyNickname = function (set, profile, dex, replace) {
		if (profile && profile.shiny === 'yes') set.shiny = true;
		if (profile && profile.shiny === 'no') set.shiny = false;
		var name = T.nickname(set, profile, dex);
		if (name && (replace || !set.name || T.id(set.name) === T.id(set.species))) set.name = name;
		return set;
	};
	T.compatibility = function (build, set, format, dex) {
		if (T.id(build.set.species) !== T.id(set.species)) return 'Different species/form';
		if (!dex.species.get(build.set.species).exists) return 'Species unavailable';
		return build.format && build.format !== format ? 'Different format: validate after applying' : 'Legality not checked';
	};
	if (!exports.TeambuilderRoom || !exports.TeambuilderRoom.prototype) return;
	var proto = exports.TeambuilderRoom.prototype;
	var escape = function (text) { return BattleLog.escapeHTML(String(text || '')); };
	var button = function (name, text, value) { return '<button class="button" name="' + name + '" value="' + escape(value) + '">' + escape(text) + '</button> '; };
	T.teamSignature = function (team) { return JSON.stringify([team.name, team.format, team.folder, team.team]); };
	T.teamKey = function (team) {
		if (!team) return '';
		if (team.toolsKey) return team.toolsKey;
		var records = Storage.prefs('teamtoolbindings') || [], used = {};
		(Storage.teams || [team]).forEach(function (entry) { if (entry.toolsKey) used[entry.toolsKey] = true; });
		(Storage.teams || [team]).forEach(function (entry) {
			if (entry.toolsKey) return;
			var signature = T.teamSignature(entry), record = records.find(function (r) { return r.signature === signature && !used[r.id]; });
			entry.toolsKey = record ? record.id : T.uid(); used[entry.toolsKey] = true;
		});
		if (!team.toolsKey) team.toolsKey = T.uid();
		return team.toolsKey;
	};
	proto.toolsData = function (readOnly) {
		var stored = this.toolsPendingData || Storage.prefs('pokemontools');
		var data = stored && stored.version === 1 && Array.isArray(stored.builds) && Array.isArray(stored.nicknames) ? (readOnly ? Object.assign({}, stored) : T.clone(stored)) : T.empty();
		var key = T.teamKey(this.curTeam), settings = data.teamProfiles && data.teamProfiles[key];
		if (key) { data.selectedNickname = settings ? settings.id : ''; data.autoNickname = settings ? settings.auto : false; }
		return data;
	};
	proto.teamToolState = function (data) {
		var teams = (Storage.teams || []).slice();
		if (this.deletedTeam && this.deletedTeamLoc >= 0) teams.push(this.deletedTeam);
		var keys = new Set(), records = [];
		teams.forEach(function (team) {var key = T.teamKey(team); if (!keys.has(key)) {keys.add(key); records.push({id:key, signature:T.teamSignature(team)});}});
		if (data.teamProfiles) Object.keys(data.teamProfiles).forEach(function (key) {if (!keys.has(key)) delete data.teamProfiles[key];});
		return records;
	};
	proto.saveToolsData = function (data, callback, savedProfile, roster) {
		var key = T.teamKey(this.curTeam), self = this, editRevision = this.nicknameEditRevision;
		if (key) {data.teamProfiles = data.teamProfiles || {}; data.teamProfiles[key] = {id:data.selectedNickname, auto:data.autoNickname};}
		var next = Object.assign({}, Storage.prefs.pendingData || Storage.prefs.data);
		if (roster) next.rosterprofiles = roster;
		next.pokemontools = T.clone(data); next.teamtoolbindings = this.teamToolState(next.pokemontools);
		if (savedProfile) {next.nicknamedrafts = Object.assign({}, next.nicknamedrafts); delete next.nicknamedrafts[savedProfile];}
		this.toolsPendingData = next.pokemontools; this.toolsSaveError = ''; this.toolsSaving = true;
		return Storage.prefs.commit(next, function (ok) {
			if (self.toolsPendingData === next.pokemontools) {self.toolsSaving = false; if (ok) {self.toolsPendingData = null; self.toolsSaveError = '';}}
			if (!ok) {
				self.toolsSaveError = 'Not saved. Your edits are kept here; retry Save or download a backup before closing.';
				app.addPopupMessage(self.toolsSaveError);
			}
			if (!ok || (!self.toolsSaving && editRevision === self.nicknameEditRevision)) self.$('.nickname-save-status').text(ok ? 'All changes saved' : self.toolsSaveError);
			if (callback) callback(ok);
		});
	};
	proto.saveTeamToolBindings = function () {
		var next = Object.assign({}, Storage.prefs.pendingData || Storage.prefs.data);
		var data = T.clone(next.pokemontools || T.empty());
		next.teamtoolbindings = this.teamToolState(data);
		if (next.pokemontools) next.pokemontools = data;
		Storage.prefs.commit(next);
	};
	var saveWithBindings = proto.save;
	proto.save = function () { var result = saveWithBindings.apply(this, arguments); this.saveTeamToolBindings(); return result; };
	['delete', 'undoDelete', 'saveBackup'].forEach(function (name) {
		var original = proto[name];
		if (!original) return;
		proto[name] = function () {var result = original.apply(this, arguments); this.saveTeamToolBindings(); return result;};
	});
	proto.toolsCommit = function () {
		this.curTeam.team = Storage.packTeam(this.curSetList);
		this.curTeam.iconCache = '';
		this.save();
		this.update();
	};
	proto.toolsSetIndex = function (btn) { return Number($(btn).closest('li[value]').attr('value')); };
	var renderSet = proto.renderSet;
	proto.renderSet = function (set, index) {
		var html = renderSet.call(this, set, index);
		if (!set.species) return html;
		var data = this.toolsData(true), self = this;
		var builds = data.builds.filter(function (b) { return !Dex.isSpeciesHidden(b.set.species) && T.id(b.set.species) === T.id(set.species); });
		var open = this.openSetTools && this.openSetTools.has(set);
		var selectedBuild = this.selectedSavedSets && this.selectedSavedSets.get(set);
		var box = '<details class="set-tools-panel set-tools-compact"' + (open ? ' open' : '') + '><summary title="Saved sets, roster lists and battle forms">Set &amp; form</summary><div class="set-tools-content"><div class="set-tools-header"><button type="button" class="button close-set-tools" name="closeSetTools" value="' + index + '" aria-label="Close saved set and form tools">Close <span aria-hidden="true">&times;</span></button></div><span class="set-tools-state"></span><div class="set-tools-row"><span class="set-tools-label">Saved set</span><div class="set-tools-controls"><select class="saved-build-choice" aria-label="Saved build for ' + escape(set.species) + '"><option value="">Load a saved set…</option>';
		builds.forEach(function (b) {
			box += '<option value="' + escape(b.id) + '"' + (selectedBuild === b.id ? ' selected' : '') + '>' + escape(b.name) + ' — ' + escape(T.compatibility(b, set, self.curTeam.format, self.curTeam.dex)) + '</option>';
		});
		box += '</select>' + button('applySavedBuild', 'Load selected set') + button('saveNamedBuild', 'Save this Pokémon…') + button('updateSavedBuild', 'Overwrite saved set');
		if (this.buildUndo && this.buildUndo.team === this.curTeam && this.buildUndo.applied === set) box += button('undoSavedBuild', 'Undo apply');
		box += '</div></div><!-- SET PROFILE ACTIONS --><!-- SET FORM PREVIEW --></div></details>';
		return html.replace(/<\/li>$/, box + '</li>');
	};
	proto.toggleSetTools = function (event) {
		var index = this.toolsSetIndex(event.currentTarget), set = this.curSetList[index];
		if (!set) return;
		event.preventDefault();
		var panel = $(event.currentTarget).parent()[0];
		if (panel.open) {this.closeSetTools(index, event.currentTarget); return;}
		if (!this.openSetTools) this.openSetTools = new WeakMap();
		panel.open = true;
		this.openSetTools.set(set, true);
	};
	proto.setToolsKeydown = function (event) {
		if ((event.key !== 'Escape' && event.keyCode !== 27) || event.isComposing || event.defaultPrevented ||
			(event.isDefaultPrevented && event.isDefaultPrevented())) return;
		var panel = $(event.target).closest('.set-tools-panel')[0];
		if (!panel || panel !== event.currentTarget || !panel.open) return;
		// Native selects, text editing and nested dialogs retain their own Escape behavior.
		if ($(event.target).closest('select, input, textarea, [contenteditable], [role="combobox"], [role="listbox"], [role="dialog"], .profile-add-panel').length) return;
		var nested = $(event.target).closest('details')[0];
		if (nested && nested !== panel) return;
		event.preventDefault(); event.stopPropagation();
		this.closeSetTools(this.toolsSetIndex(panel), panel);
	};
	proto.events['click .set-tools-panel > summary'] = 'toggleSetTools';
	proto.events['keydown .set-tools-panel'] = 'setToolsKeydown';
	proto.events['click .picker-filter-panel > summary'] = 'togglePickerFilters';
	proto.togglePickerFilters = function (event) { this.pickerFiltersOpen = !$(event.currentTarget).parent().prop('open'); };
	proto.saveNamedBuild = function (value, btn) {
		var index = this.toolsSetIndex(btn), team = this.curTeam, self = this;
		var snapshot = T.cleanSet(this.curSetList[index]);
		app.addPopupPrompt('Name this ' + snapshot.species + ' build:', 'Save build', function (name) {
			if (!name || !name.trim() || self.curTeam !== team) return;
			var data = self.toolsData();
			data.builds.push({id: T.uid(), name: name.trim().slice(0, 80), format: team.format || '', set: snapshot});
			self.saveToolsData(data);
			self.update();
		});
	};
	proto.loadSavedBuildNow = function (index, build, keepAppearance) {
		if (!this.curSetList[index] || !this.curTeam.dex.species.get(build.set.species).exists || Dex.isSpeciesHidden(build.set.species)) return app.addPopupMessage('This form is unavailable in the current format.');
		this.buildUndo = {team: this.curTeam, index: index, set: T.clone(this.curSetList[index])};
		var current = this.curSetList[index];
		this.curSetList[index] = T.buildResult(current, build.set, keepAppearance);
		this.buildUndo.applied = this.curSetList[index];
		this.selectedSavedSets = this.selectedSavedSets || new WeakMap(); this.selectedSavedSets.set(this.curSetList[index], build.id);
		this.openSetTools = this.openSetTools || new WeakMap(); this.openSetTools.set(this.curSetList[index], true);
		if (this.curSet === current || this.curSetLoc === index) this.curSet = this.curSetList[index];
		this.toolsView = false; this.profilesView = false;
		this.toolsCommit();
		this.buildUndo.snapshot = T.clone(this.buildUndo.applied);
	};
	proto.updateSavedBuild = function (value, btn) {
		var index = this.toolsSetIndex(btn), id = $(btn).closest('li').find('.saved-build-choice').val();
		var data = this.toolsData(), build = data.builds.find(function (b) { return b.id === id; });
		if (!build) return app.addPopupMessage('Choose the saved set to update.');
		this.libraryUndo = {field: 'builds', entry: T.clone(build), overwrite: true};
		build.set = T.cleanSet(this.curSetList[index]);
		build.format = this.curTeam.format || '';
		this.libraryUndo.after = T.clone(build);
		this.saveToolsData(data);
		this.update();
	};
	proto.undoSavedBuild = function () {
		var undo = this.buildUndo;
		if (!undo || undo.team !== this.curTeam) return;
		const index = this.curSetList.indexOf(undo.applied);
		if (index < 0) { this.buildUndo = null; return; }
		if (!undo.snapshot || JSON.stringify(undo.snapshot) !== JSON.stringify(undo.applied)) return app.addPopupMessage('This set changed after applying the build. Undo would overwrite those edits.');
		this.curSetList[index] = T.clone(undo.set);
		if (this.openSetTools) this.openSetTools.set(this.curSetList[index], true);
		if (this.curSetLoc === index) this.curSet = this.curSetList[index];
		this.buildUndo = null;
		this.toolsCommit();
	};
	T.namedBuilds = function (sets, name, format) {
		if (!sets || !sets.length) throw new Error('Paste at least one Showdown set.');
		return sets.map(function (set) {
			if (!Dex.species.get(set.species).exists) throw new Error('Unknown Pokémon: ' + set.species);
			return {id: T.uid(), name: (name ? name + (sets.length > 1 ? ' — ' + set.species : '') : set.name || set.species).slice(0, 80), format: format || '', set: T.cleanSet(set)};
		});
	};
	proto.saveImportedBuilds = function () {
		this.saveNicknameDraft();
		try {
			var builds = T.namedBuilds(Storage.importTeam(String(this.$('.imported-build-sets').val())), String(this.$('.imported-build-name').val()).trim(), this.curTeam && this.curTeam.format);
			var data = this.toolsData(); data.builds = data.builds.concat(builds);
			this.saveToolsData(data); if (this.libraryInputDraft) {this.libraryInputDraft.importName = ''; this.libraryInputDraft.importSets = '';} this.showToolsManager();
		} catch (err) { app.addPopupMessage(err.message); }
	};
	proto.addLibraryBuild = function (id) {
		this.saveNicknameDraft();
		if (!this.curTeam || !this.curSetList) return app.addPopupMessage('Open the team you want to add this build to first.');
		var data = this.toolsData(), build = data.builds.find(function (b) { return b.id === id; });
		if (!build) return;
		if (!this.curTeam.dex.species.get(build.set.species).exists || Dex.isSpeciesHidden(build.set.species)) return app.addPopupMessage('This Pokémon is unavailable in the selected format.');
		var set = T.cleanSet(build.set);
		if (data.autoNickname) T.applyNickname(set, data.nicknames.find(function (p) { return p.id === data.selectedNickname; }), this.curTeam.dex, false);
		var index = this.curSetList.findIndex(function (entry) { return !entry.species; });
		if (index < 0) index = this.curSetList.length;
		if (index >= (this.curTeam.capacity || 6)) return app.addPopupMessage('This team is full. Select a Pokémon slot and use Replace selected set instead.');
		this.curSetList[index] = set;
		this.curSet = null; this.curSetLoc = -1; this.toolsView = false; this.profilesView = false;
		this.toolsCommit();
	};
	T.libraryTabs = function (active) {
		return '<nav class="library-tabs" aria-label="Library sections">' + [['names', 'Name profiles'], ['sets', 'Saved sets'], ['lists', 'Pokémon lists']].map(function (tab) { return '<button type="button" class="button" name="libraryTab" value="' + tab[0] + '" aria-pressed="' + (active === tab[0]) + '">' + tab[1] + '</button>'; }).join('') + '</nav>';
	};
	T.libraryHeader = function (active) {
		return '<div class="library-topbar">' + button('back', '← Back to builder') + '<button type="button" class="button" name="back" aria-label="Close library">Close ×</button></div><header class="library-heading"><h2>Team Builder library</h2><button type="button" class="button" name="showLibraryBackup">Backup &amp; restore</button></header>' + T.libraryTabs(active) + '<p class="library-local-note">Saved in this browser only. Keep a backup for another device.</p>';
	};
	T.formatLabel = function (id) {
		var format = window.BattleFormats && window.BattleFormats[id];
		if (format && format.name) return format.name;
		if (!id) return 'Any format';
		return id.replace(/^gen(\d+)/i, 'Gen $1 · ').replace(/(doubles|singles|freeforall|nationaldex|nofield|rockyfield)/gi, function (part) {return ' ' + ({doubles:'Doubles', singles:'Singles', freeforall:'Free-for-all', nationaldex:'National Dex', nofield:'No field', rockyfield:'Rocky Field'})[part.toLowerCase()] + ' ';}).replace(/game$/i, '').replace(/\s+/g, ' ').trim();
	};
	T.nicknameState = function (profile) {
		return JSON.stringify([Object.keys(profile.entries || {}).sort().map(function (id) {return [id, profile.entries[id]];}), Object.keys(profile.genderEntries || {}).sort().map(function (id) {return [id, Object.keys(profile.genderEntries[id]).sort().map(function (gender) {return [gender, profile.genderEntries[id][gender]];})];}), profile.shiny || '', !!profile.gendered, !!profile.fallback]);
	};
	proto.showToolsManager = function () {
		this.destroySearch();
		this.toolsView = true;
		this.pendingProfileApply = null;
		var data = this.toolsData(), section = this.librarySection === 'sets' ? 'sets' : 'names';
		this.librarySection = section;
		var html = '<div class="pad local-tools-manager library-clean">' + T.libraryHeader(section);
		html += '<section class="tools-panel library-sets"><header class="library-section-heading"><div><h3>Saved sets</h3><p>Reuse moves, items, abilities and stats.</p></div></header><p id="library-team-context" class="library-context" role="status"></p><label class="library-search-label">Find a saved set<input type="search" class="textbox build-library-search" aria-label="Search saved sets" placeholder="Pokémon, set name, ability or move" /></label>';
		if (!data.builds.some(function (b) {return !Dex.isSpeciesHidden(b.set.species);})) html += '<div class="library-empty"><h4>No saved sets yet</h4><p>In the builder, open <strong>Set &amp; form → Save this Pokémon</strong>, or import a Showdown set below.</p></div>';
		data.builds.forEach(function (b) {
			if (Dex.isSpeciesHidden(b.set.species)) return;
			html += '<article class="saved-build-entry" data-search="' + escape([b.name, b.set.species, b.set.ability, (b.set.moves || []).join(' ')].join(' ').toLowerCase()) + '"><header><div><h4>' + escape(b.name) + '</h4><span>' + escape(b.set.species) + '</span></div><small class="library-format" title="' + escape(b.format || '') + '">' + escape(T.formatLabel(b.format)) + '</small></header><p class="library-set-summary">' + escape([b.set.ability, b.set.item, b.set.nature].filter(Boolean).join(' · ')) + '<br />' + escape((b.set.moves || []).join(' / ')) + '</p><div class="library-actions library-set-actions">' + button('addLibraryBuild', 'Add to team', b.id) + button('replaceLibraryBuild', 'Preview replacement', b.id) + '</div><details class="library-secondary"><summary>Manage set</summary><div class="library-actions">' + button('renameToolEntry', 'Rename', 'build:' + b.id) + button('duplicateToolEntry', 'Duplicate', 'build:' + b.id) + button('deleteToolEntry', 'Delete', 'build:' + b.id) + '</div></details></article>';
		});
		html += '<p class="library-search-empty" hidden>No saved sets match. Try a Pokémon or move name.</p><details class="library-secondary"><summary>Import Showdown sets</summary><label>Set name or group<input class="textbox imported-build-name" placeholder="e.g. Rain offense" maxlength="80" /></label><textarea class="textbox imported-build-sets" rows="6" aria-label="Showdown sets to save" placeholder="Paste one or more Showdown sets"></textarea>' + button('saveImportedBuilds', 'Save imported sets') + '</details></section>';
		var profile = data.nicknames.find(function (p) {return p.id === data.selectedNickname;});
		var draft = profile && (Storage.prefs('nicknamedrafts') || {})[profile.id];
		html += '<section class="tools-panel library-names"><header class="library-section-heading"><div><h3>Name profiles</h3><p>Save nicknames and optional appearance rules.</p></div></header><section class="library-step"><h4><span class="library-step-number">1</span> Choose a profile</h4><div class="library-profile-picker"><label>Name profile<select class="nickname-profile-choice"><option value="">Choose a profile…</option>';
		data.nicknames.forEach(function (p) {html += '<option value="' + escape(p.id) + '"' + (data.selectedNickname === p.id ? ' selected' : '') + '>' + escape(p.name) + '</option>';});
		html += '</select></label>' + button('newNicknameProfile', 'New profile') + (this.curTeam && (this.curSetList || []).some(function (set) {return !!set.species;}) ? button('createTeamNameProfile', 'Create from this team') : '') + '</div>';
		if (profile) html += '<label class="library-check"><input type="checkbox" class="auto-nickname"' + (data.autoNickname ? ' checked' : '') + ' /> Use for newly added Pokémon</label><details class="library-secondary"><summary>Manage profile</summary><div class="library-actions">' + button('renameToolEntry', 'Rename', 'nickname:' + profile.id) + button('duplicateToolEntry', 'Duplicate', 'nickname:' + profile.id) + button('deleteToolEntry', 'Delete', 'nickname:' + profile.id) + '</div></details>';
		else html += '<div class="library-empty"><p>Create a profile, then add Pokémon and their nicknames. Your team stays unchanged until you preview and apply.</p></div>';
		html += '</section>';
		if (profile) {
			var appearance = draft || profile;
			html += '<section class="library-step"><h4><span class="library-step-number">2</span> Add Pokémon &amp; names</h4><div class="library-row-tools">' + T.nicknameGroupOptions(this.rosterData ? this.rosterData().profiles : []) + '<input type="search" class="textbox nickname-search" aria-label="Find an existing nickname" placeholder="Find an existing entry" /><label><input type="checkbox" class="nickname-team-only" /> Team only</label>' + button('addTeamNicknameRows', 'Add team Pokémon') + '</div><div class="nickname-rows"><div class="nickname-row nickname-head"><span>Pokémon / form</span><span>Nickname</span><span class="nickname-gender-heading">Applies to</span><span></span></div>';
			if (!(draft ? draft.rows.length : Object.keys(profile.entries).length + Object.keys(profile.genderEntries || {}).length)) html += '<p class="library-empty nickname-empty-hint">Start with a Pokémon and its nickname below.</p>';
			if (draft) draft.rows.filter(function (row) {return row[0].trim() || row[1].trim();}).forEach(function (row) {html += T.nicknameRow(row[0], row[1], row[2]);});
			else {Object.keys(profile.entries).sort().forEach(function (id) {html += T.nicknameRow(Dex.species.get(id).name, profile.entries[id]);}); Object.keys(profile.genderEntries || {}).sort().forEach(function (id) {Object.keys(profile.genderEntries[id]).forEach(function (gender) {html += T.nicknameRow(Dex.species.get(id).name, profile.genderEntries[id][gender], gender);});});}
			html += T.nicknameRow('', '') + '</div><datalist id="nickname-species-options">';
			Object.keys(window.BattlePokedex || {}).forEach(function (id) {
				if (!Dex.isSpeciesHidden(id)) html += '<option value="' + escape(Dex.species.get(id).name) + '"></option>';
			});
			html += '</datalist><div class="library-actions library-save-actions">' + button('addNicknameRow', 'Add row') + button('saveNicknameMappings', 'Save profile') + '<span class="nickname-save-status" role="status" aria-live="polite">' + (this.toolsSaving ? 'Saving…' : this.toolsSaveError || (draft ? 'Unsaved changes · draft kept' : 'All changes saved')) + '</span></div><details class="library-secondary"><summary>Appearance &amp; name rules</summary><div class="library-rule-grid"><label>Shiny appearance<select class="nickname-shiny"><option value="">Keep current appearance</option><option value="yes"' + (appearance.shiny === 'yes' ? ' selected' : '') + '>Make every Pokémon shiny</option><option value="no"' + (appearance.shiny === 'no' ? ' selected' : '') + '>Make every Pokémon non-shiny</option></select></label><label class="library-check"><input type="checkbox" class="nickname-gendered"' + (appearance.gendered ? ' checked' : '') + ' /> Enable gender-specific names</label><label class="library-check"><input type="checkbox" class="nickname-fallback"' + (appearance.fallback ? ' checked' : '') + ' /> Use base-species names for unlisted forms</label></div><details class="library-help"><summary>How these rules work</summary><p id="nickname-gender-help">Any gender is the default. A matching gender-specific entry overrides it when enabled. An unspecified gender uses the default.</p><p>Shiny rules affect the whole team, even Pokémon without a nickname entry. Form fallback uses the base species only when the form has no entry.</p></details></details><details class="library-secondary"><summary>Paste a nickname list</summary><p class="tools-note">One Pokémon = nickname per line. Updates existing default names; gender-specific names stay separate.</p><textarea class="textbox nickname-paste" rows="4" aria-label="Paste nickname list" placeholder="Togekiss = Deneb"></textarea>' + button('pasteNicknameRows', 'Apply pasted names') + '</details></section><section class="library-step library-apply-step"><h4><span class="library-step-number">3</span> Preview for your team</h4><label class="library-check"><input type="checkbox" class="nickname-replace" /> Replace existing nicknames</label><p class="tools-note">Leave this off to keep names you already chose. Preview every change before applying.</p><div class="library-actions">' + button('applyNicknameToTeam', 'Preview changes') + '<span class="library-preview-context tools-note"></span></div></section>';
		}
		html += '</section><details class="tools-panel library-backup"><summary>Backup &amp; restore</summary><p class="tools-note">Includes saved name profiles and sets. Lists, teams and unsaved drafts are not included.</p><p>' + button('downloadToolsBackup', 'Download backup') + '<label class="button">Import backup<input type="file" class="tools-backup-file" accept=".json,application/json" /></label></p><details class="library-secondary"><summary>Advanced: JSON import / export</summary><p class="tools-note">Import adds copies; it does not replace your profiles.</p><textarea class="textbox tools-transfer" rows="6" aria-label="Build and nickname library JSON">' + escape(JSON.stringify(data, null, 2)) + '</textarea><div class="library-actions">' + button('exportToolsLibrary', 'Refresh export') + button('importToolsLibrary', 'Import library') + '</div></details></details></div>';
		this.$el.html(html);
		this.refreshLibraryControls();
		this.restoreLibraryView();
	};
	proto.libraryKeydown = function (event) {
		if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented || (event.isDefaultPrevented && event.isDefaultPrevented())) return;
		if ($(event.target).closest('input,textarea,select,[contenteditable],[role="combobox"],[role="dialog"]').length) return;
		event.preventDefault(); event.stopPropagation(); this.back();
	};
	proto.libraryPreviewKeydown = function (event) {
		if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented || $(event.target).closest('input,textarea,select').length) return;
		event.preventDefault(); event.stopPropagation();
		if ($(event.currentTarget).hasClass('build-comparison')) this.cancelBuildComparison(); else this.cancelProfileApply();
	};
	proto.events['keydown .library-clean'] = 'libraryKeydown';
	proto.events['keydown .profile-apply-preview[role=dialog]'] = 'libraryPreviewKeydown';
	proto.showLibraryBackup = function () {
		this.captureLibraryView(); this.saveNicknameDraft(); this.profilesView = false; this.librarySection = 'names'; this.showToolsManager();
		this.$('.library-backup').prop('open', true); var summary = this.$('.library-backup > summary')[0]; if (summary) {summary.focus(); summary.scrollIntoView({block:'nearest'});}
	};
	proto.exportToolsLibrary = function () { if (!this.saveNicknameMappings(this.exportToolsLibrary.bind(this))) return; this.libraryTransferDirty = false; if (this.libraryInputDraft) delete this.libraryInputDraft.transfer; this.$('.tools-transfer').val(JSON.stringify(this.toolsData(), null, 2)).focus().select(); };
	proto.importToolsLibrary = function () {
		this.saveNicknameDraft();
		try {
			var incoming = T.parse(this.$('.tools-transfer').val()), data = this.toolsData();
			data.builds = data.builds.concat(incoming.builds);
			data.nicknames = data.nicknames.concat(incoming.nicknames);
			this.saveToolsData(data); this.libraryTransferDirty = false; if (this.libraryInputDraft) delete this.libraryInputDraft.transfer;
			this.showToolsManager();
		} catch (err) { app.addPopupMessage(err.message); }
	};
	proto.newNicknameProfile = function () {
		this.saveNicknameDraft();
		var self = this;
		app.addPopupPrompt('Profile name:', 'New name profile', function (name) {
			if (!name || !name.trim()) return;
			var data = self.toolsData(), id = T.uid();
			data.nicknames.push({id: id, name: name.trim().slice(0, 80), entries: {}, fallback: false});
			data.selectedNickname = id;
			self.saveToolsData(data);
			self.showToolsManager();
			var input = self.$('.nickname-species')[0]; if (input) input.focus();
		});
	};
	T.nicknameRow = function (species, name, gender) {
		var choices = '<select class="nickname-gender" aria-label="Nickname applies to" aria-describedby="nickname-gender-help">' + [['', 'Any gender (default)'], ['M', 'Male only'], ['F', 'Female only'], ['N', 'Genderless only']].map(function (option) {return '<option value="' + option[0] + '"' + (gender === option[0] ? ' selected' : '') + '>' + option[1] + '</option>';}).join('') + '</select>';
		return '<div class="nickname-row"><input type="search" class="textbox nickname-species" list="nickname-species-options" aria-label="Pokémon or form" placeholder="Search Pokémon or form" value="' + escape(species) + '" /><input class="textbox nickname-value" aria-label="Nickname" placeholder="Enter nickname" maxlength="24" value="' + escape(name) + '" />' + choices + button('removeNicknameRow', 'Remove') + '</div>';
	};
	T.nicknameEntries = function (rows) {
		var entries = {};
		rows.forEach(function (row, index) {
			var raw = row[0].trim(), name = row[1].trim(), species = Dex.species.get(raw);
			if (!raw && !name) return;
			if (!species.exists) throw new Error('Row ' + (index + 1) + ': choose a valid Pokémon or form.');
			if (!name || /[\x00-\x1f|\[\]]/.test(name) || Array.from(name).length > 24) throw new Error(species.name + ': enter a nickname of 1–24 characters, without | or brackets.');
			if (entries[species.id] && entries[species.id] !== name) throw new Error('Conflicting nicknames for ' + species.name + '. Keep one name per Pokémon and gender.');
			entries[species.id] = name;
		});
		return entries;
	};
	T.nicknameMappings = function (rows) {
		var result = {entries: {}, genderEntries: {}};
		var firstRows = {};
		rows.forEach(function (row, index) {
			var parsed = T.nicknameEntries([row]);
			Object.keys(parsed).forEach(function (id) {
				var gender = row[2] || '';
				if (gender && !['M', 'F', 'N'].includes(gender)) throw new Error('Invalid gender.');
				var dest = gender ? (result.genderEntries[id] || (result.genderEntries[id] = {})) : result.entries;
				var key = gender || id;
				var identity = id + ':' + gender;
				if (dest[key] && dest[key] !== parsed[id]) {
					throw new Error('Conflicting nicknames for ' + Dex.species.get(id).name + ' (' + (gender || 'any gender') + ') in rows ' + firstRows[identity] + ' and ' + (index + 1) + '. Keep one name or choose different genders.');
				}
				firstRows[identity] = firstRows[identity] || index + 1;
				dest[key] = parsed[id];
			});
		});
		return result;
	};
	T.nicknameList = function (text) {
		return text.split(/\r?\n/).filter(function (line) { return line.trim(); }).map(function (line) {
			var match = line.match(/^(.*?)\s*(?:=|—|–|\s-\s)\s*(.+)$/);
			if (!match) throw new Error('Use Pokémon = nickname on each line.');
			return [match[1], match[2]];
		});
	};
	proto.addNicknameRow = function () { this.$('.nickname-rows').append(T.nicknameRow('', '')); this.$('.nickname-row').last().attr('data-new-member', 'true'); this.$('.nickname-species').last().focus(); this.saveNicknameDraft(); };
	proto.removeNicknameRow = function (value, btn) {
		var row = $(btn).closest('.nickname-row');
		if (row.attr('data-group-entry')) row.find('.nickname-value').val('');
		else row.remove();
		this.saveNicknameDraft();
	};
	proto.pasteNicknameRows = function () {
		try {
			var rows = T.nicknameList(String(this.$('.nickname-paste').val()));
			T.nicknameEntries(rows);
			var self = this;
			rows.forEach(function (row) {
				var id = Dex.species.get(row[0].trim()).id, matches = self.$('.nickname-row').not('.nickname-head').filter(function () {
					var existing = $(this);
					return !existing.find('.nickname-gender').val() && Dex.species.get(String(existing.find('.nickname-species').val())).id === id;
				});
				if (matches.length) matches.find('.nickname-value').val(row[1].trim());
				else self.$('.nickname-rows').append(T.nicknameRow(row[0], row[1]));
			});
			this.$('.nickname-paste').val('');
			this.saveNicknameDraft();
		} catch (err) { app.addPopupMessage(err.message); }
	};
	proto.saveNicknameMappings = function (completed) {
		if (!this.toolsView) return true;
		var data = this.toolsData(), profile = data.nicknames.find(function (p) { return p.id === data.selectedNickname; });
		if (!profile) return true;
		var rows = T.nicknameEditorRows(this);
		try {
			var mapped = T.nicknameMappings(rows);
			if (this.$('.nickname-add-members').prop('checked')) this.addNamedProfileMembers(profile, mapped);
			profile.entries = mapped.entries; profile.genderEntries = mapped.genderEntries;
		} catch (err) { app.addPopupMessage(err.message); return false; }
		profile.fallback = !!this.$('.nickname-fallback').prop('checked');
		profile.shiny = this.$('.nickname-shiny').val() || '';
		profile.gendered = !!this.$('.nickname-gendered').prop('checked');
		var self = this, synchronous = true;
		var result = this.saveToolsData(data, function (ok) {
			if (ok && self.refreshNicknameGroup) self.refreshNicknameGroup();
			if (ok && !synchronous && typeof completed === 'function') completed();
		}, profile.id);
		synchronous = false;
		return result === true;
	};
	proto.nicknameSettingsChange = function () {
		this.saveNicknameDraft(); this.captureLibraryView();
		var data = this.toolsData(), selected = this.$('.nickname-profile-choice').val() || '';
		if (selected !== data.selectedNickname && this.libraryViews && this.libraryViews.names) {this.libraryViews.names.names = ''; this.libraryViews.names.teamOnly = false;}
		data.selectedNickname = selected; data.autoNickname = !!this.$('.auto-nickname').prop('checked');
		this.saveToolsData(data); this.showToolsManager();
		var choice = this.$('.nickname-profile-choice')[0]; if (choice) choice.focus({preventScroll:true});
	};
	proto.nameProfileSelect = function (cls, label, blank, selected, profiles) {
		var html = '<select class="' + cls + '" aria-label="' + escape(label) + '"><option value="">' + escape(blank) + '</option>';
		if (cls === 'team-profile-filter') html += '<option value="-"' + (selected === '-' ? ' selected' : '') + '>Unassigned</option>';
		profiles.forEach(function (profile) {
			html += '<option value="' + escape(profile.id) + '"' + (selected === profile.id ? ' selected' : '') + '>' + escape(profile.name) + '</option>';
		});
		return html + '</select>';
	};
	proto.pasteNamePicker = function (mode) {
		var profiles = this.toolsData(true).nicknames;
		if (!profiles.length) return '';
		return '<label class="paste-profile-label">' + (mode === 'import' ? 'Import names' : 'PokéPaste names') + ' ' +
			this.nameProfileSelect('paste-name-profile', 'Nickname profile for ' + mode,
				mode === 'import' ? 'Keep pasted names' : 'Use team names', '', profiles) + '</label>';
	};
	proto.withProfileNames = function (sets, id) {
		if (!id) return sets;
		var profile = this.toolsData(true).nicknames.find(function (p) { return p.id === id; });
		if (!profile) return sets;
		var copy = Storage.cloneTeam(sets), dex = this.curTeam.dex;
		copy.forEach(function (set) {
			var name = T.nickname(set, profile, dex);
			if (name) set.name = name;
		});
		return copy;
	};
	proto.quickTeamNames = function () {
		var before = Storage.cloneTeam(this.curSetList);
		var after = this.withProfileNames(before, this.toolsData(true).selectedNickname);
		var count = after.filter(function (s, i) { return s.name !== before[i].name; }).length;
		if (!count) return this.$('.quick-name-status').text('No matching changes.');
		this.pendingProfileApply = {team:this.curTeam, before:before, after:after};
		this.confirmProfileApply();
	};
	proto.filterProfileTeams = function (event) {
		this.teamProfileFilter = event.currentTarget.value;
		this.filterTeamList();
		this.$('.teampane').scrollTop(0);
	};
	proto.events['change .team-profile-filter'] = 'filterProfileTeams';
	proto.applyNicknameProfile = function (index) {
		if (!this.curTeam || !this.curSetList[Number(index)]) return;
		var data = this.toolsData(), profile = data.nicknames.find(function (p) { return p.id === data.selectedNickname; });
		if (!profile) return app.addPopupMessage('Open the library and choose a name profile first.');
		T.applyNickname(this.curSetList[Number(index)], profile, this.curTeam.dex, false);
		this.toolsCommit();
	};
	proto.applyNicknameToTeam = function () {
		if (!this.saveNicknameMappings(this.applyNicknameToTeam.bind(this))) return;
		if (!this.curTeam || !this.curSetList) return app.addPopupMessage('Open a team first.');
		var data = this.toolsData(), profile = data.nicknames.find(function (p) { return p.id === data.selectedNickname; });
		if (!profile) return app.addPopupMessage('Choose a name profile first.');
		var replace = !!this.$('.nickname-replace').prop('checked'), dex = this.curTeam.dex;
		var before = Storage.cloneTeam(this.curSetList), after = Storage.cloneTeam(before);
		after.forEach(function (set) { T.applyNickname(set, profile, dex, replace); });
		this.pendingProfileApply = {team: this.curTeam, before: before, after: after};
		var names = after.filter(function (set, i) { return set.name !== before[i].name; }).length;
		var shiny = after.filter(function (set, i) { return !!set.shiny !== !!before[i].shiny; }).length;
		this.$('.profile-apply-preview').remove();
		this.$el.append('<div class="pad profile-apply-preview" role="dialog" aria-label="Preview profile changes" tabindex="-1"><b>' + escape(profile.name) + '</b>: ' + names + ' nickname changes, ' + shiny + ' shiny changes.' + T.profileChanges(before, after, profile, dex) + '<div class="profile-confirm-actions">' + button('confirmProfileApply', 'Apply to whole team') + button('cancelProfileApply', 'Cancel') + '</div></div>');
		this.$('.profile-apply-preview td').each(function () {
			$(this).attr('data-heading', $(this).closest('table').find('th').eq(this.cellIndex).text());
		});
		this.$('.profile-apply-preview').focus();
	};
	proto.confirmProfileApply = function () {
		var pending = this.pendingProfileApply;
		if (!pending || pending.team !== this.curTeam || Storage.packTeam(pending.before) !== Storage.packTeam(this.curSetList)) return app.addPopupMessage('The team changed. Preview these changes again.');
		this.profileApplyUndo = pending;
		this.curSetList = Storage.cloneTeam(pending.after); Storage.activeSetList = this.curSetList;
		if (this.curSet && this.curSetLoc >= 0) this.curSet = this.curSetList[this.curSetLoc];
		this.pendingProfileApply = null; this.toolsCommit();
		this.profileApplyUndo.after = Storage.cloneTeam(this.curSetList);
		var toolbar = this.$('.quick-team-names').first();
		if (toolbar.length) {
			toolbar.find('.quick-name-status').text('Applied.');
			toolbar.append(button('undoProfileApply', 'Undo'));
		} else {
			this.$el.prepend('<div class="pad profile-apply-preview">Profile applied. ' + button('undoProfileApply', 'Undo profile changes') + '</div>');
		}
	};
	proto.cancelProfileApply = function () { this.pendingProfileApply = null; this.$('.profile-apply-preview').not('.build-comparison').remove(); var trigger = this.$('[name=applyNicknameToTeam]:visible')[0]; if (trigger) trigger.focus({preventScroll:true}); };
	proto.undoProfileApply = function () {
		var undo = this.profileApplyUndo;
		if (!undo || undo.team !== this.curTeam || Storage.packTeam(undo.after) !== Storage.packTeam(this.curSetList)) return app.addPopupMessage('The team changed after applying. Undo would overwrite those edits.');
		this.curSetList = Storage.cloneTeam(undo.before); Storage.activeSetList = this.curSetList;
		if (this.curSet && this.curSetLoc >= 0) this.curSet = this.curSetList[this.curSetLoc];
		this.profileApplyUndo = null; this.toolsCommit();
	};
	var originalRosterManager = proto.showRosterProfiles;
	proto.openRosterManager = function () { this.saveNicknameDraft(); this.toolsView = false; originalRosterManager.call(this); };
	proto.filterSavedBuilds = function (event) {
		var query = event.currentTarget.value.toLowerCase().trim(), shown = 0;
		this.$('.saved-build-entry').each(function () {var match = $(this).attr('data-search').includes(query); $(this).toggle(match); if (match) shown++;});
		this.$('.library-search-empty').prop('hidden', !query || !!shown);
	};
	proto.replaceLibraryBuild = function (id) {
		this.saveNicknameDraft();
		if (!this.curTeam || !this.curSet) return app.addPopupMessage('Select the Pokémon slot to replace first.');
		var build = this.toolsData().builds.find(function (b) { return b.id === id; });
		if (!build || !this.curTeam.dex.species.get(build.set.species).exists || Dex.isSpeciesHidden(build.set.species)) return;
		var index = this.curSetList.indexOf(this.curSet); if (index < 0) return;
		this.openBuildComparison(index, build);
	};
	proto.saveNicknameDraft = function () {
		var data = this.toolsData(), id = data.selectedNickname; if (!id || !this.toolsView || !this.$('.nickname-rows').length) return;
		this.nicknameEditRevision = (this.nicknameEditRevision || 0) + 1;
		this.captureLibraryView();
		var rows = T.nicknameEditorRows(this);
		var drafts = Storage.prefs('nicknamedrafts') || {}, profile = data.nicknames.find(function (p) {return p.id === id;});
		var draft = {rows:T.nonemptyNicknameRows(rows), shiny:this.$('.nickname-shiny').val() || '', gendered:!!this.$('.nickname-gendered').prop('checked'), fallback:!!this.$('.nickname-fallback').prop('checked')};
		var unchanged = false;
		try {unchanged = !!profile && T.nicknameState(Object.assign({}, T.nicknameMappings(draft.rows), draft)) === T.nicknameState(profile);} catch (error) {}
		if (unchanged) delete drafts[id]; else drafts[id] = draft;
		Storage.prefs('nicknamedrafts', drafts);
		this.$('.nickname-save-status').text(this.toolsSaving ? 'Saving…' : this.toolsSaveError || (unchanged ? 'All changes saved' : 'Unsaved changes · draft kept'));
		if (this.pendingProfileApply) this.cancelProfileApply();
	};
	proto.renameToolEntry = function (key) {
		this.saveNicknameDraft();
		var self = this, parts = key.split(':'), field = parts[0] === 'build' ? 'builds' : 'nicknames';
		app.addPopupPrompt('New name:', 'Rename', function (name) {
			if (!name || !name.trim()) return;
			var data = self.toolsData(), entry = data[field].find(function (x) { return x.id === parts[1]; });
			if (!entry) return;
			entry.name = name.trim().slice(0, 80);
			self.saveToolsData(data);
			self.showToolsManager();
		});
	};
	proto.duplicateToolEntry = function (key) {
		this.saveNicknameDraft();
		var parts = key.split(':'), field = parts[0] === 'build' ? 'builds' : 'nicknames', data = this.toolsData();
		var entry = data[field].find(function (x) { return x.id === parts[1]; });
		if (!entry) return;
		var copy = T.clone(entry);
		if (field === 'nicknames') {
			var draft = (Storage.prefs('nicknamedrafts') || {})[entry.id];
			if (draft) {
				try { Object.assign(copy, T.nicknameMappings(draft.rows), {shiny: draft.shiny, gendered: draft.gendered, fallback: draft.fallback}); } catch (err) { return app.addPopupMessage('Fix the nickname draft before duplicating: ' + err.message); }
			}
		}
		copy.id = T.uid();
		copy.name += ' (copy)';
		data[field].push(copy);
		this.saveToolsData(data);
		this.showToolsManager();
	};
	proto.deleteToolEntry = function (key) {
		var parts = key.split(':'), field = parts[0] === 'build' ? 'builds' : 'nicknames', data = this.toolsData();
		this.saveNicknameDraft();
		this.libraryUndo = {field: field, entry: T.clone(data[field].find(function (entry) { return entry.id === parts[1]; })), selected: data.selectedNickname};
		data[field] = data[field].filter(function (x) { return x.id !== parts[1]; });
		if (data.selectedNickname === parts[1]) data.selectedNickname = '';
		this.saveToolsData(data);
		this.showToolsManager();
	};
	var setPokemon = proto.setPokemon;
	proto.setPokemon = function (value, next) {
		var previous = this.curSet, manualName = previous && previous.name && T.id(previous.name) !== T.id(previous.species) ? previous.name : '';
		var previousSpecies = previous && previous.species;
		var result = setPokemon.call(this, value, false);
		// Blurring an unchanged species must not replace the input receiving focus.
		if (!this.curSet || this.curSet.species === previousSpecies) {
			if (next && this.curSet) this.focusChartInput(this.curSet.item ? 'ability' : 'item', true);
			return result;
		}
		var data = this.toolsData();
		if (manualName && this.curSet) this.curSet.name = manualName;
		if (this.curSet && data.autoNickname) {
			var profile = data.nicknames.find(function (p) { return p.id === data.selectedNickname; });
			T.applyNickname(this.curSet, profile, this.curTeam.dex, false);
		}
		if (this.curSet) {
			this.updateSetTop(); // Repaint profile-applied gender and shiny settings, not just the nickname.
			if (next) this.focusChartInput(this.curSet.item ? 'ability' : 'item', true);
		}
		return result;
	};
	var profiles = proto.renderRosterProfiles;
	proto.renderRosterProfiles = function () {
		var html = profiles.apply(this, arguments), data = this.toolsData(true);
		if (this.profilesView) return html;
		var active = data.nicknames.find(function (p) { return p.id === data.selectedNickname; });
		// Keep the Pokémon-list manager reachable while editing a set.
		html = html.replace(/<\/div>$/, '<span class="active-name-profile">Names: ' + escape(active ? active.name : 'None') + '</span></div>');
		return html;
	};
	var update = proto.update;
	proto.update = function () {
		if (this.toolsView) return this.showToolsManager();
		var result = update.apply(this, arguments);
		if (this.curTeam && !this.profilesView && !this.validationView && !this.exportMode) {
			var data = this.toolsData(true);
			var html = '<div class="quick-team-names"><label>Names ' +
				this.nameProfileSelect('team-profile-choice', 'Team name profile', 'None', data.selectedNickname, data.nicknames) +
				'</label><button type="button" name="quickTeamNames" class="button" title="Replace matching nicknames only"' +
				(data.selectedNickname ? '' : ' disabled') + '>Apply names</button> ' +
				button('applyNicknameToTeam', 'Preview') + button('showToolsManager', 'Library') +
				'<span class="quick-name-status" role="status"></span></div>';
			this.$('.team-profile-drawer, .team-profile-toolbar, .quick-team-names').remove();
			// Keep List/Team and the Pokémon tabs first; tools belong in the content flow.
			this.$('.teamchartbox').first().prepend(html);
		}
		return result;
	};
	proto.changeTeamNicknameProfile = function (event) {
		var data = this.toolsData(), id = event.currentTarget.value;
		if (data.selectedNickname === id) return;
		data.selectedNickname = id; this.saveToolsData(data);
		this.$('[name=quickTeamNames]').prop('disabled', !id);
		this.$('.quick-name-status').text('');
		var profile = data.nicknames.find(function (entry) { return entry.id === id; });
		this.$('.active-name-profile').text('Names: ' + (profile ? profile.name : 'None'));
		this.refreshLibraryControls();
	};
	proto.events['change .team-profile-choice'] = 'changeTeamNicknameProfile';
	var back = proto.back;
	proto.back = function () {
		if (this.toolsView || this.profilesView) {
			this.captureLibraryView(); this.saveNicknameDraft(); this.toolsView = false; this.profilesView = false;
			this.pendingProfileApply = null; this.rosterImportPreview = null; this.update();
			var opener = this.$('[name=showToolsManager]:visible')[0] || this.$('[name=showRosterProfiles]:visible')[0]; if (opener) opener.focus({preventScroll:true});
			return;
		}
		return back.apply(this, arguments);
	};
	proto.events['change .nickname-profile-choice'] = 'nicknameSettingsChange';
	proto.events['change .auto-nickname'] = 'nicknameSettingsChange';
	proto.events['input .nickname-row input'] = 'saveNicknameDraft';
	proto.events['change .nickname-gender, .nickname-shiny, .nickname-gendered, .nickname-fallback'] = 'saveNicknameDraft';
	proto.events['input .build-library-search'] = 'filterSavedBuilds';
	proto.libraryTransferEdited = function () {this.libraryTransferDirty = true; this.captureLibraryView();};
	proto.events['input .tools-transfer'] = 'libraryTransferEdited';
	// Item search uses descriptions and activation data exported from this server checkout.
	T.itemMetadata = {"parasectite":{"text":"Allows Parasect, including its Rejuv or Parasite form, to Mega Evolve.", "tags":["mega evolution transformation", "evolution"]}, "anomalycore":{"text":"If held by a designated Pulse or Rift Pokemon, this Anomaly Core allows it to undergo its Pulse or Rift Evolution in battle.", "tags":["mega evolution transformation", "evolution"]}, "belliboltite":{"text":"If held by a Bellibolt, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "sunflorite":{"text":"If held by a Sunflora, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "claydolite":{"text":"If held by a Claydol, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "abilityshield":{"text":"Holder's Ability cannot be changed, suppressed, or ignored by any effect.", "tags":[]}, "abomasite":{"text":"If held by an Abomasnow, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "absolite":{"text":"If held by an Absol, this item allows it to Mega Evolve into Mega Absol in battle.", "tags":["mega evolution transformation", "evolution"]}, "absolitez":{"text":"If held by an Absol, this item allows it to Mega Evolve into Mega Absol Z in battle.", "tags":["mega evolution transformation", "evolution"]}, "absorbbulb":{"text":"Raises Sp. Atk by 1 if hit by Water or on Misty/Water Surface/Underwater. Single use.", "tags":[]}, "adamantcrystal":{"text":"If held by a Dialga, its Steel- and Dragon-type attacks have 1.2x power.", "tags":[]}, "adamantorb":{"text":"If held by a Dialga, its Steel- and Dragon-type attacks have 1.2x power.", "tags":[]}, "adrenalineorb":{"text":"Raises holder's Speed by 1 stage if it gets affected by Intimidate. Single use.", "tags":[]}, "aerodactylite":{"text":"If held by an Aerodactyl, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "aggronite":{"text":"If held by an Aggron, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "aguavberry":{"text":"Restores 1/2 max HP at 1/4 max HP or less; confuses if -SpD Nature. Single use.", "tags":["healing recovery", "low HP pinch healing"], "threshold":0.25}, "airballoon":{"text":"Holder is immune to Ground-type attacks. Pops when holder is hit.", "tags":[]}, "alakazite":{"text":"If held by an Alakazam, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "aloraichiumz":{"text":"Alolan Raichu with Thunderbolt can use Stoked Sparksurfer once per battle.", "tags":[]}, "altarianite":{"text":"If held by an Altaria, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "ampharosite":{"text":"If held by an Ampharos, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "amplifieldrock":{"text":"Extends temporary terrains and room effects created by the holder, usually by 3 turns.", "tags":[]}, "apicotberry":{"text":"Raises holder's Sp. Def by 1 stage when at 1/4 max HP or less. Single use.", "tags":["low HP pinch stat boost", "offense offensive boost"], "threshold":0.25}, "armorfossil":{"text":"Can be revived into Shieldon.", "tags":[]}, "aspearberry":{"text":"Holder is cured if it is frozen. Single use.", "tags":["status cure"]}, "assaultvest":{"text":"Holder's Sp. Def is 1.5x, but it can only select damaging moves.", "tags":["defense defensive boost"]}, "audinite":{"text":"If held by an Audino, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "auspiciousarmor":{"text":"Evolves Charcadet into Armarouge when used.", "tags":["evolution"]}, "babiriberry":{"text":"Halves damage taken from a supereffective Steel-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "banettite":{"text":"If held by a Banette, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "barbaracite":{"text":"If held by a Barbaracle, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "baxcalibrite":{"text":"If held by a Baxcalibur, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "beastball":{"text":"A special Poke Ball designed to catch Ultra Beasts.", "tags":[]}, "beedrillite":{"text":"If held by a Beedrill, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "berryjuice":{"text":"Restores 20 HP when at 1/2 max HP or less. Single use.", "tags":["healing recovery", "low HP pinch healing"], "threshold":0.5}, "berrysweet":{"text":"Evolves Milcery into Alcremie when held and spun around.", "tags":["evolution"]}, "bignugget":{"text":"A big nugget of pure gold that gives off a lustrous gleam.", "tags":[]}, "bigroot":{"text":"Holder gains 1.3x HP from draining/Aqua Ring/Ingrain/Leech Seed/Strength Sap.", "tags":[]}, "bindingband":{"text":"Holder's partial-trapping moves deal 1/6 max HP per turn instead of 1/8.", "tags":[]}, "blackbelt":{"text":"Holder's Fighting-type attacks have 1.2x power.", "tags":[]}, "blackglasses":{"text":"Holder's Dark-type attacks have 1.2x power.", "tags":[]}, "blacksludge":{"text":"Each turn, Poison types or Parasitism holders heal 1/16 max HP; others lose 1/8.", "tags":["healing recovery"]}, "blastoisinite":{"text":"If held by a Blastoise, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "blazikenite":{"text":"If held by a Blaziken, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "blueorb":{"text":"If held by a Kyogre, this item triggers its Primal Reversion in battle.", "tags":[]}, "blunderpolicy":{"text":"If the holder misses due to accuracy, its Speed is raised by 2 stages. Single use.", "tags":[]}, "boosterenergy":{"text":"Activates the Protosynthesis or Quark Drive Abilities. Single use.", "tags":[]}, "bottlecap":{"text":"Used for Hyper Training. One of a Pokemon's stats is calculated with an IV of 31.", "tags":[]}, "brightpowder":{"text":"The accuracy of attacks against the holder is 0.9x.", "tags":[]}, "buggem":{"text":"Holder's first successful Bug-type attack will have 1.3x power. Single use.", "tags":[]}, "buginiumz":{"text":"Once per battle, converts a damaging Bug-type move into Savage Spin-Out, or gives a Bug-type status move its Z-effect.", "tags":[]}, "bugmemory":{"text":"Holder's Multi-Attack is Bug type. RKS System gives Tinted Lens and Shield Dust.", "tags":[]}, "burndrive":{"text":"Holder's Techno Blast is Fire type.", "tags":[]}, "cameruptite":{"text":"If held by a Camerupt, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "cellbattery":{"text":"Raises holder's Attack by 1 if hit by an Electric-type attack. Single use.", "tags":[]}, "chandelurite":{"text":"If held by a Chandelure, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "charcoal":{"text":"Holder's Fire-type attacks have 1.2x power.", "tags":[]}, "charizarditex":{"text":"If held by a Charizard, this item allows it to Mega Evolve into either Mega Charizard X or Mega Charizard Y.", "tags":["mega evolution transformation", "evolution"]}, "charizarditey":{"text":"If held by a Charizard, this item allows it to Mega Evolve into either Mega Charizard X or Mega Charizard Y.", "tags":["mega evolution transformation", "evolution"]}, "chartiberry":{"text":"Halves damage taken from a supereffective Rock-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "cheriberry":{"text":"Holder cures itself if it is paralyzed. Single use.", "tags":["status cure"]}, "cherishball":{"text":"A rare Poke Ball that has been crafted to commemorate an occasion.", "tags":[]}, "chesnaughtite":{"text":"If held by a Chesnaught, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "chestoberry":{"text":"Holder wakes up if it is asleep. Single use.", "tags":["status cure"]}, "chilanberry":{"text":"Halves damage taken from a Normal-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "chilldrive":{"text":"Holder's Techno Blast is Ice type.", "tags":[]}, "chimechite":{"text":"If held by a Chimecho, this item allows it to Mega Evolve into either Chimecho-Mega or Chimecho-Mega-Y in battle.", "tags":["mega evolution transformation", "evolution"]}, "chippedpot":{"text":"Evolves Sinistea-Antique into Polteageist-Antique when used.", "tags":["evolution"]}, "choiceband":{"text":"Holder's Attack is 1.5x, but it can only select the first move it executes.", "tags":["offense offensive boost"]}, "choicescarf":{"text":"Holder's Speed is 1.5x, but it can only select the first move it executes.", "tags":[]}, "choicespecs":{"text":"Holder's Sp. Atk is 1.5x, but it can only select the first move it executes.", "tags":["offense offensive boost"]}, "chopleberry":{"text":"Halves damage taken from a supereffective Fighting-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "clawfossil":{"text":"Can be revived into Anorith.", "tags":[]}, "clearamulet":{"text":"Prevents other Pokemon from lowering the holder's stat stages.", "tags":[]}, "clefablite":{"text":"If held by a Clefable, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "haxorite":{"text":"If held by a Haxorus, this item allows it to Mega Evolve into Haxorus-Mega in battle.", "tags":["mega evolution transformation", "evolution"]}, "arbokite":{"text":"If held by an Arbok, this item allows it to Mega Evolve into either Arbok-Mega-X or Arbok-Mega-Y in battle.", "tags":["mega evolution transformation", "evolution"]}, "cinderite":{"text":"", "tags":["mega evolution transformation"]}, "ledianite":{"text":"", "tags":["mega evolution transformation"]}, "aridiate":{"text":"", "tags":["mega evolution transformation"]}, "clawitzerite":{"text":"", "tags":["mega evolution transformation"]}, "zangoosite":{"text":"", "tags":["mega evolution transformation"]}, "sevipite":{"text":"", "tags":["mega evolution transformation"]}, "salazzite":{"text":"", "tags":["mega evolution transformation"]}, "arbolivite":{"text":"", "tags":["mega evolution transformation"]}, "tyrantrumite":{"text":"", "tags":["mega evolution transformation"]}, "torterranite":{"text":"", "tags":["mega evolution transformation"]}, "infernite":{"text":"", "tags":["mega evolution transformation"]}, "empoleonite":{"text":"", "tags":["mega evolution transformation"]}, "aurorite":{"text":"", "tags":["mega evolution transformation"]}, "miloticide":{"text":"", "tags":["mega evolution transformation"]}, "cloversweet":{"text":"Evolves Milcery into Alcremie when held and spun around.", "tags":["evolution"]}, "cobaberry":{"text":"Halves damage taken from a supereffective Flying-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "colburberry":{"text":"Halves damage taken from a supereffective Dark-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "cornerstonemask":{"text":"Ogerpon-Cornerstone: 1.2x power attacks; Terastallize to gain Embody Aspect.", "tags":[]}, "coverfossil":{"text":"Can be revived into Tirtouga.", "tags":[]}, "covertcloak":{"text":"The holder is not affected by the secondary effect of another Pokemon's attack. Attacks with secondary effects that are prevented include those with a chance (even 100%) to paralyze, sleep, freeze, burn, poison, confuse, cause the holder to flinch, cause the holder's stat stages to be lowered, as well as Anchor Shot, Eerie Spell, Fling, Psychic Noise, Salt Cure, Spirit Shackle, Syrup Bomb, and Throat Chop. The effect of Sparkling Aria is prevented if the holder is the only target. Secondary effects added by King's Rock, Razor Fang, and the Poison Touch, Stench, and Toxic Chain Abilities are also prevented against the holder.", "tags":[]}, "crabominite":{"text":"If held by a Crabominable, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "crackedpot":{"text":"Evolves Sinistea into Polteageist when used.", "tags":["evolution"]}, "custapberry":{"text":"Holder moves first in its priority bracket when at 1/4 max HP or less. Single use.", "tags":[]}, "damprock":{"text":"Holder's use of Rain Dance lasts 8 turns instead of 5.", "tags":[]}, "darkgem":{"text":"Holder's first successful Dark-type attack will have 1.3x power. Single use.", "tags":[]}, "darkiniumz":{"text":"Once per battle, converts a damaging Dark-type move into Black Hole Eclipse, or gives a Dark-type status move its Z-effect.", "tags":[]}, "darkmemory":{"text":"Holder's Multi-Attack is Dark type. RKS System gives Pressure and Intimidate.", "tags":[]}, "darkranite":{"text":"If held by a Darkrai, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "dawnstone":{"text":"Evolves male Kirlia into Gallade and female Snorunt into Froslass when used.", "tags":["mega evolution transformation", "evolution"]}, "decidiumz":{"text":"Decidueye with Spirit Shackle can use Sinister Arrow Raid once per battle.", "tags":[]}, "deepseascale":{"text":"If held by a Clamperl, its Sp. Def is doubled. Evolves Clamperl into Gorebyss when traded.", "tags":["defense defensive boost", "evolution"]}, "deepseatooth":{"text":"If held by a Clamperl, its Sp. Atk is doubled. Evolves Clamperl into Huntail when traded.", "tags":["offense offensive boost", "evolution"]}, "delphoxite":{"text":"If held by a Delphox, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "destinyknot":{"text":"If holder becomes infatuated, the other Pokemon also becomes infatuated.", "tags":[]}, "diancite":{"text":"If held by a Diancie, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "diveball":{"text":"A Poke Ball that works especially well on Pokemon that live underwater.", "tags":[]}, "domefossil":{"text":"Can be revived into Kabuto.", "tags":[]}, "dousedrive":{"text":"Holder's Techno Blast is Water type.", "tags":[]}, "dracoplate":{"text":"Holder's Dragon-type attacks have 1.2x power. Judgment is Dragon type.", "tags":[]}, "dragalgite":{"text":"If held by a Dragalge, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "dragonfang":{"text":"Holder's Dragon-type attacks have 1.2x power.", "tags":[]}, "dragongem":{"text":"Holder's first successful Dragon-type attack will have 1.3x power. Single use.", "tags":[]}, "dragoninite":{"text":"If held by a Dragonite, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "dragoniumz":{"text":"Once per battle, converts a damaging Dragon-type move into Devastating Drake, or gives a Dragon-type status move its Z-effect.", "tags":[]}, "dragonmemory":{"text":"Holder's Multi-Attack is Dragon type. RKS System gives Marvel Scale and Tough Claws.", "tags":[]}, "dragonscale":{"text":"Evolves Seadra into Kingdra when traded.", "tags":["evolution"]}, "drampanite":{"text":"If held by a Drampa, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "dreadplate":{"text":"Holder's Dark-type attacks have 1.2x power. Judgment is Dark type.", "tags":[]}, "dreamball":{"text":"A Poke Ball that makes it easier to catch wild Pokémon while they're asleep.", "tags":[]}, "dubiousdisc":{"text":"Evolves Porygon2 into Porygon-Z when traded.", "tags":["evolution"]}, "duskball":{"text":"A Poke Ball that makes it easier to catch wild Pokemon at night or in caves.", "tags":[]}, "duskstone":{"text":"Evolves Murkrow into Honchkrow, Misdreavus into Mismagius, Lampent into Chandelure, and Doublade into Aegislash when used.", "tags":["mega evolution transformation", "evolution"]}, "earthplate":{"text":"Holder's Ground-type attacks have 1.2x power. Judgment is Ground type.", "tags":[]}, "eelektrossite":{"text":"If held by an Eelektross, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "eeviumz":{"text":"Eevee forms: heals 1/16 max HP each turn; Extreme Evoboost via Last Resort or Veevee Volley.", "tags":["healing recovery"]}, "ejectbutton":{"text":"If holder survives a hit, it immediately switches out to a chosen ally. Single use.", "tags":[]}, "ejectpack":{"text":"If the holder's stat stages are lowered, it switches to a chosen ally. Single use.", "tags":[]}, "electirizer":{"text":"Evolves Electabuzz into Electivire when traded.", "tags":["evolution"]}, "electricgem":{"text":"Holder's first successful Electric-type attack will have 1.3x power. Single use.", "tags":[]}, "electricmemory":{"text":"Holder's Multi-Attack is Electric type. RKS System gives Transistor and Lightning Rod.", "tags":[]}, "electriumz":{"text":"Once per battle, converts a damaging Electric-type move into Gigavolt Havoc, or gives a Electric-type status move its Z-effect.", "tags":[]}, "emboarite":{"text":"", "tags":["mega evolution transformation"]}, "elementalseed":{"text":"If the terrain is a Elemental Terrain, boosts the holder in a unique way. Single use.", "tags":["offense offensive boost"]}, "enigmaberry":{"text":"Restores 1/4 max HP after holder is hit by a supereffective move. Single use.", "tags":["healing recovery"]}, "eviolite":{"text":"If holder's species can evolve, its Defense and Sp. Def are 1.5x.", "tags":["defense defensive boost", "evolution"]}, "excadrite":{"text":"If held by an Excadrill, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "expertbelt":{"text":"Holder's attacks that are super effective against the target do 1.2x damage.", "tags":[]}, "fairiumz":{"text":"Once per battle, converts a damaging Fairy-type move into Twinkle Tackle, or gives a Fairy-type status move its Z-effect.", "tags":[]}, "fairyfeather":{"text":"Holder's Fairy-type attacks have 1.2x power.", "tags":[]}, "fairygem":{"text":"Holder's first successful Fairy-type attack will have 1.3x power. Single use.", "tags":[]}, "fairymemory":{"text":"Holder's Multi-Attack is Fairy type. RKS System gives Invigorate and Friend Guard.", "tags":[]}, "falinksite":{"text":"If held by a Falinks, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "fastball":{"text":"A Poke Ball that makes it easier to catch Pokemon which are quick to run away.", "tags":[]}, "feraligite":{"text":"If held by a Feraligatr, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "fightinggem":{"text":"Holder's first successful Fighting-type attack will have 1.3x power. Single use.", "tags":[]}, "fightingmemory":{"text":"Holder's Multi-Attack is Fighting type. RKS System gives Inner Focus and Sheer Force.", "tags":[]}, "fightiniumz":{"text":"Once per battle, converts a damaging Fighting-type move into All-Out Pummeling, or gives a Fighting-type status move its Z-effect.", "tags":[]}, "figyberry":{"text":"Restores 1/2 max HP at 1/4 max HP or less; confuses if -Atk Nature. Single use.", "tags":["healing recovery", "low HP pinch healing"], "threshold":0.25}, "firegem":{"text":"Holder's first successful Fire-type attack will have 1.3x power. Single use.", "tags":[]}, "firememory":{"text":"Holder's Multi-Attack is Fire type. RKS System gives Soul Fire and Flame Body.", "tags":[]}, "firestone":{"text":"Evolves Vulpix into Ninetales, Growlithe into Arcanine, Eevee into Flareon, and Pansear into Simisear when used.", "tags":["evolution"]}, "firiumz":{"text":"Once per battle, converts a damaging Fire-type move into Inferno Overdrive, or gives a Fire-type status move its Z-effect.", "tags":[]}, "fistplate":{"text":"Holder's Fighting-type attacks have 1.2x power. Judgment is Fighting type.", "tags":[]}, "flameorb":{"text":"At the end of every turn, this item attempts to burn the holder.", "tags":[]}, "flameplate":{"text":"Holder's Fire-type attacks have 1.2x power. Judgment is Fire type.", "tags":[]}, "floatstone":{"text":"Holder's weight is halved.", "tags":[]}, "floettite":{"text":"If held by an Eternal Flower Floette, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "flowersweet":{"text":"Evolves Milcery into Alcremie when held and spun around.", "tags":["evolution"]}, "flyinggem":{"text":"Holder's first successful Flying-type attack will have 1.3x power. Single use.", "tags":[]}, "flyingmemory":{"text":"Holder's Multi-Attack is Flying type. RKS System gives Gale Wings and Air Lock.", "tags":[]}, "flygonite":{"text":"Allows Flygon to Mega Evolve into Flygon-Mega or Flygon-Mega-Z.", "tags":["mega evolution transformation", "evolution"]}, "flyiniumz":{"text":"Once per battle, converts a damaging Flying-type move into Supersonic Skystrike, or gives a Flying-type status move its Z-effect.", "tags":[]}, "focusband":{"text":"Holder has a 10% chance to survive an attack that would KO it with 1 HP.", "tags":[]}, "focussash":{"text":"If holder's HP is full, will survive an attack that would KO it with 1 HP. Single use.", "tags":[]}, "fossilizedbird":{"text":"Can revive into Dracozolt with Fossilized Drake or Arctozolt with Fossilized Dino.", "tags":[]}, "fossilizeddino":{"text":"Can revive into Arctovish with Fossilized Fish or Arctozolt with Fossilized Bird.", "tags":[]}, "fossilizeddrake":{"text":"Can revive into Dracozolt with Fossilized Bird or Dracovish with Fossilized Fish.", "tags":[]}, "fossilizedfish":{"text":"Can revive into Dracovish with Fossilized Drake or Arctovish with Fossilized Dino.", "tags":[]}, "friendball":{"text":"A Poke Ball that makes caught Pokemon more friendly.", "tags":[]}, "froslassite":{"text":"If held by a Froslass, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "fullincense":{"text":"Holder moves last in its priority bracket.", "tags":[]}, "galaricacuff":{"text":"Evolves Galarian Slowpoke into Galarian Slowbro when used.", "tags":["evolution"]}, "galaricawreath":{"text":"Evolves Galarian Slowpoke into Galarian Slowking when used.", "tags":["evolution"]}, "galladite":{"text":"If held by a Gallade, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "ganlonberry":{"text":"Raises holder's Defense by 1 stage when at 1/4 max HP or less. Single use.", "tags":["low HP pinch stat boost", "offense offensive boost"], "threshold":0.25}, "garchompite":{"text":"If held by a Garchomp, this item allows it to Mega Evolve into Mega Garchomp.", "tags":["mega evolution transformation", "evolution"]}, "garchompitez":{"text":"If held by a Garchomp, this item allows it to Mega Evolve into Mega Garchomp Z.", "tags":["mega evolution transformation", "evolution"]}, "gardevoirite":{"text":"If held by a Gardevoir, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "gengarite":{"text":"If held by a Gengar, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "ghostgem":{"text":"Holder's first successful Ghost-type attack will have 1.3x power. Single use.", "tags":[]}, "ghostiumz":{"text":"Once per battle, converts a damaging Ghost-type move into Never-Ending Nightmare, or gives a Ghost-type status move its Z-effect.", "tags":[]}, "ghostmemory":{"text":"Holder's Multi-Attack is Ghost type. RKS System gives Soul Fire and Cursed Body.", "tags":[]}, "glalitite":{"text":"If held by a Glalie, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "glimmoranite":{"text":"If held by a Glimmora, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "goldbottlecap":{"text":"Used for Hyper Training. All of a Pokemon's stats are calculated with an IV of 31.", "tags":[]}, "golisopite":{"text":"Allows Golisopod or Golisopod-Aevian to Mega Evolve into its own Mega form.", "tags":["mega evolution transformation", "evolution"]}, "megagolisopite":{"text":"If held by a regular Golisopod, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "golurkite":{"text":"If held by a Golurk, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "grassgem":{"text":"Holder's first successful Grass-type attack will have 1.3x power. Single use.", "tags":[]}, "grassiumz":{"text":"Once per battle, converts a damaging Grass-type move into Bloom Doom, or gives a Grass-type status move its Z-effect.", "tags":[]}, "grassmemory":{"text":"Holder's Multi-Attack is Grass type. RKS System gives Hospitality and Chlorophyll.", "tags":[]}, "greatball":{"text":"A high-performance Ball that provides a higher catch rate than a Poke Ball.", "tags":[]}, "greninjite":{"text":"If held by a Greninja, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "gripclaw":{"text":"Holder's partial-trapping moves always last 7 turns.", "tags":[]}, "griseouscore":{"text":"If held by a Giratina, its Ghost- and Dragon-type attacks have 1.2x power.", "tags":[]}, "griseousorb":{"text":"If held by a Giratina, its Ghost- and Dragon-type attacks have 1.2x power.", "tags":[]}, "groundgem":{"text":"Holder's first successful Ground-type attack will have 1.3x power. Single use.", "tags":[]}, "groundiumz":{"text":"Once per battle, converts a damaging Ground-type move into Tectonic Rage, or gives a Ground-type status move its Z-effect.", "tags":[]}, "groundmemory":{"text":"Holder's Multi-Attack is Ground type. RKS System gives Sand Rush and Stamina.", "tags":[]}, "gyaradosite":{"text":"If held by a Gyarados, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "habanberry":{"text":"Halves damage taken from a supereffective Dragon-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "hardstone":{"text":"Holder's Rock-type attacks have 1.2x power.", "tags":[]}, "hawluchanite":{"text":"If held by a Hawlucha, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "healball":{"text":"A remedial Poke Ball that restores the caught Pokemon's HP and status problem.", "tags":[]}, "hearthflamemask":{"text":"Ogerpon-Hearthflame: 1.2x power attacks; Terastallize to gain Embody Aspect.", "tags":[]}, "heatranite":{"text":"If held by a Heatran, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "heatrock":{"text":"Holder's use of Sunny Day lasts 8 turns instead of 5.", "tags":[]}, "heavyball":{"text":"A Poke Ball for catching very heavy Pokemon.", "tags":[]}, "heavydutyboots":{"text":"When switching in, the holder is unaffected by hazards on its side of the field.", "tags":[]}, "helixfossil":{"text":"Can be revived into Omanyte.", "tags":[]}, "heracronite":{"text":"If held by a Heracross, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "houndoominite":{"text":"If held by a Houndoom, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "iapapaberry":{"text":"Restores 1/2 max HP at 1/4 max HP or less; confuses if -Def Nature. Single use.", "tags":["healing recovery", "low HP pinch healing"], "threshold":0.25}, "icegem":{"text":"Holder's first successful Ice-type attack will have 1.3x power. Single use.", "tags":[]}, "icememory":{"text":"Holder's Multi-Attack is Ice type. RKS System gives Ice Body and Slush Rush.", "tags":[]}, "icestone":{"text":"Evolves Alolan Sandshrew into Alolan Sandslash, Alolan Vulpix into Alolan Ninetales, Eevee into Glaceon, and Galarian Darumaka into Galarian Darmanitan when used.", "tags":["evolution"]}, "icicleplate":{"text":"Holder's Ice-type attacks have 1.2x power. Judgment is Ice type.", "tags":[]}, "iciumz":{"text":"Once per battle, converts a damaging Ice-type move into Subzero Slammer, or gives a Ice-type status move its Z-effect.", "tags":[]}, "icyrock":{"text":"Holder's use of Snowscape lasts 8 turns instead of 5.", "tags":[]}, "inciniumz":{"text":"Incineroar with Darkest Lariat can use Malicious Moonsault once per battle.", "tags":[]}, "insectplate":{"text":"Holder's Bug-type attacks have 1.2x power. Judgment is Bug type.", "tags":[]}, "ironball":{"text":"Holder is grounded, Speed halved. If Flying type, takes neutral Ground damage.", "tags":[]}, "ironplate":{"text":"Holder's Steel-type attacks have 1.2x power. Judgment is Steel type.", "tags":[]}, "jabocaberry":{"text":"If holder is hit by a physical move, attacker loses 1/8 of its max HP. Single use.", "tags":[]}, "jawfossil":{"text":"Can be revived into Tyrunt.", "tags":[]}, "kangaskhanite":{"text":"If held by a Kangaskhan, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "kasibberry":{"text":"Halves damage taken from a supereffective Ghost-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "kebiaberry":{"text":"Halves damage taken from a supereffective Poison-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "keeberry":{"text":"Raises holder's Defense by 1 stage after it is hit by a physical attack. Single use.", "tags":["offense offensive boost"]}, "kingsrock":{"text":"Holder's attacks without a chance to make the target flinch gain a 10% chance to make the target flinch. Evolves Poliwhirl into Politoed and Slowpoke into Slowking when traded.", "tags":["evolution"]}, "kommoniumz":{"text":"Kommo-o with Clanging Scales can use Clangorous Soulblaze once per battle.", "tags":[]}, "laggingtail":{"text":"Holder moves last in its priority bracket.", "tags":[]}, "lansatberry":{"text":"Holder gains the Focus Energy effect when at 1/4 max HP or less. Single use.", "tags":["low HP pinch stat boost"], "threshold":0.25}, "latiasite":{"text":"If held by a Latias, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "latiosite":{"text":"If held by a Latios, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "laxincense":{"text":"The accuracy of attacks against the holder is 0.9x.", "tags":[]}, "leafstone":{"text":"Evolves Gloom into Vileplume, Weepinbell into Victreebel, Exeggcute into Exeggutor or Alolan Exeggutor, Eevee into Leafeon, Nuzleaf into Shiftry, and Pansage into Simisage when used.", "tags":["evolution"]}, "leek":{"text":"If held by a Farfetch’d or Sirfetch’d, its critical hit ratio is raised by 2 stages.", "tags":[]}, "leftovers":{"text":"At the end of every turn, holder restores 1/16 of its max HP.", "tags":["healing recovery"]}, "leppaberry":{"text":"Restores 10 PP to the first of the holder's moves to reach 0 PP. Single use.", "tags":[]}, "levelball":{"text":"A Poke Ball for catching Pokemon that are a lower level than your own.", "tags":[]}, "liechiberry":{"text":"Raises holder's Attack by 1 stage when at 1/4 max HP or less. Single use.", "tags":["low HP pinch stat boost", "offense offensive boost"], "threshold":0.25}, "lifeorb":{"text":"Holder's attacks do 1.3x damage, and it loses 1/10 its max HP after the attack.", "tags":[]}, "lightball":{"text":"Pikachu forms: Atk/SpA 2x, Def/SpD 1.5x; heals 1/16 each turn.", "tags":["healing recovery", "offense offensive boost", "defense defensive boost"]}, "lightclay":{"text":"Holder's use of Aurora Veil, Light Screen, or Reflect lasts 8 turns instead of 5.", "tags":[]}, "loadeddice":{"text":"The holder's multi-hit moves hit 5 or 6 times when possible. If the first hit is successful, the holder's use of Triple Kick or Triple Axel hits 3 times.", "tags":[]}, "lopunnite":{"text":"If held by a Lopunny, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "loveball":{"text":"Poke Ball for catching Pokemon that are the opposite gender of your Pokemon.", "tags":[]}, "lovesweet":{"text":"Evolves Milcery into Alcremie when held and spun around.", "tags":["evolution"]}, "lucarionite":{"text":"If held by a Lucario, this item allows it to Mega Evolve into Mega Lucario in battle.", "tags":["mega evolution transformation", "evolution"]}, "lucarionitez":{"text":"If held by a Lucario, this item allows it to Mega Evolve into Mega Lucario Z in battle.", "tags":["mega evolution transformation", "evolution"]}, "luckypunch":{"text":"If held by a Chansey, its critical hit ratio is raised by 2 stages.", "tags":[]}, "lumberry":{"text":"Holder cures itself if it has a non-volatile status or is confused. Single use.", "tags":["status cure"]}, "luminousmoss":{"text":"Raises holder's Sp. Def by 1 stage if hit by a Water-type attack. Single use.", "tags":[]}, "lunaliumz":{"text":"Lunala or Dawn Wings Necrozma with Moongeist Beam can use Menacing Moonraze Maelstrom once per battle.", "tags":[]}, "lureball":{"text":"A Poke Ball for catching Pokemon hooked by a Rod when fishing.", "tags":[]}, "lustrousglobe":{"text":"If held by a Palkia, its Water- and Dragon-type attacks have 1.2x power.", "tags":[]}, "lustrousorb":{"text":"If held by a Palkia, its Water- and Dragon-type attacks have 1.2x power.", "tags":[]}, "luxuryball":{"text":"A comfortable Poke Ball that makes a caught wild Pokemon quickly grow friendly.", "tags":[]}, "lycaniumz":{"text":"Any Lycanroc form with Stone Edge can use Splintered Stormshards once per battle.", "tags":[]}, "machobrace":{"text":"Holder's Speed is halved. The Klutz Ability does not ignore this effect.", "tags":[]}, "magicalseed":{"text":"If the terrain is a Magical Terrain, boosts the holder in a unique way. Single use.", "tags":["offense offensive boost"]}, "magearnite":{"text":"If held by a Magearna, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "magmarizer":{"text":"Evolves Magmar into Magmortar when traded.", "tags":["evolution"]}, "magnet":{"text":"Holder's Electric-type attacks have 1.2x power.", "tags":[]}, "magoberry":{"text":"Restores 1/2 max HP at 1/4 max HP or less; confuses if -Spe Nature. Single use.", "tags":["healing recovery", "low HP pinch healing"], "threshold":0.25}, "mail":{"text":"Cannot be given to or taken from a Pokemon, except by Covet/Knock Off/Thief.", "tags":[]}, "malamarite":{"text":"If held by a Malamar, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "maliciousarmor":{"text":"Evolves Charcadet into Ceruledge when used.", "tags":["evolution"]}, "manectite":{"text":"If held by a Manectric, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "marangaberry":{"text":"Raises holder's Sp. Def by 1 stage after it is hit by a special attack. Single use.", "tags":["offense offensive boost"]}, "marshadiumz":{"text":"Marshadow with Spectral Thief can use Soul-Stealing 7-Star Strike once per battle.", "tags":[]}, "masterball":{"text":"The best Ball with the ultimate performance. It will catch any wild Pokemon.", "tags":[]}, "masterpieceteacup":{"text":"Evolves Poltchageist-Artisan into Sinistcha-Masterpiece when used.", "tags":["evolution"]}, "mawilite":{"text":"If held by a Mawile, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "meadowplate":{"text":"Holder's Grass-type attacks have 1.2x power. Judgment is Grass type.", "tags":[]}, "medichamite":{"text":"If held by a Medicham, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "meganiumite":{"text":"If held by a Meganium, this item allows it to Mega Evolve into either Meganium-Mega or Meganium-Mega-Y in battle.", "tags":["mega evolution transformation", "evolution"]}, "mentalherb":{"text":"Cures holder of Attract, Disable, Encore, Heal Block, Taunt, Torment. Single use.", "tags":[]}, "meowsticite":{"text":"If held by a Meowstic, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "reuniclusite":{"text":"Allows Reuniclus to Mega Evolve into Mega Reuniclus in battle.", "tags":["mega evolution transformation", "evolution"]}, "metagrossite":{"text":"If held by a Metagross, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "metalalloy":{"text":"Evolves Duraludon into Archaludon when used.", "tags":["evolution"]}, "metalcoat":{"text":"Holder's Steel-type attacks have 1.2x power. Evolves Onix into Steelix and Scyther into Scizor when traded.", "tags":["evolution"]}, "metalpowder":{"text":"If held by a Ditto that hasn't Transformed, its Defense is doubled.", "tags":["defense defensive boost"]}, "metronome":{"text":"Damage of moves used on consecutive turns is increased. Max 2x after 5 turns.", "tags":[]}, "mewniumz":{"text":"Mew with Psychic can use Genesis Supernova once per battle.", "tags":[]}, "mewtwonitex":{"text":"If held by a Mewtwo, this item allows it to Mega Evolve into Mega Mewtwo X in battle.", "tags":["mega evolution transformation", "evolution"]}, "mewtwonitey":{"text":"If held by a Mewtwo, this item allows it to Mega Evolve into Mega Mewtwo Y in battle.", "tags":["mega evolution transformation", "evolution"]}, "micleberry":{"text":"Holder's next move has 1.2x accuracy when at 1/4 max HP or less. Single use.", "tags":[]}, "mimikiumz":{"text":"Mimikyu with Play Rough can use Let's Snuggle Forever once per battle.", "tags":[]}, "mindplate":{"text":"Holder's Psychic-type attacks have 1.2x power. Judgment is Psychic type.", "tags":[]}, "miracleseed":{"text":"Holder's Grass-type attacks have 1.2x power.", "tags":[]}, "mirrorherb":{"text":"When an opposing Pokemon raises a stat stage, the holder copies it. Single use.", "tags":["offense offensive boost"]}, "moonball":{"text":"A Poke Ball for catching Pokemon that evolve using the Moon Stone.", "tags":["evolution"]}, "moonstone":{"text":"Evolves Nidorina into Nidoqueen, Nidorino into Nidoking, Clefairy into Clefable, Jigglypuff into Wigglytuff, Skitty into Delcatty, and Munna into Musharna when used.", "tags":["evolution"]}, "muscleband":{"text":"Holder's physical attacks have 1.1x power.", "tags":[]}, "mysticwater":{"text":"Holder's Water-type attacks have 1.2x power.", "tags":[]}, "nestball":{"text":"A Poke Ball that works especially well on weaker Pokemon in the wild.", "tags":[]}, "netball":{"text":"A Poke Ball that works especially well on Water- and Bug-type Pokemon.", "tags":[]}, "nevermeltice":{"text":"Holder's Ice-type attacks have 1.2x power.", "tags":[]}, "normalgem":{"text":"Holder's first successful Normal-type attack will have 1.3x power. Single use.", "tags":[]}, "normaliumz":{"text":"Once per battle, converts a damaging Normal-type move into Breakneck Blitz, or gives a Normal-type status move its Z-effect.", "tags":[]}, "occaberry":{"text":"Halves damage taken from a supereffective Fire-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "oddincense":{"text":"Holder's Psychic-type attacks have 1.2x power.", "tags":[]}, "oldamber":{"text":"Can be revived into Aerodactyl.", "tags":[]}, "oranberry":{"text":"Restores 10 HP when at 1/2 max HP or less. Single use.", "tags":["healing recovery", "low HP pinch healing"], "threshold":0.5}, "ovalstone":{"text":"Evolves Happiny into Chansey when held and leveled up during the day.", "tags":["evolution"]}, "parkball":{"text":"A special Poke Ball for the Pal Park.", "tags":[]}, "passhoberry":{"text":"Halves damage taken from a supereffective Water-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "payapaberry":{"text":"Halves damage taken from a supereffective Psychic-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "pechaberry":{"text":"Holder is cured if it is poisoned. Single use.", "tags":["status cure"]}, "persimberry":{"text":"Holder is cured if it is confused. Single use.", "tags":["status cure"]}, "petayaberry":{"text":"Raises holder's Sp. Atk by 1 stage when at 1/4 max HP or less. Single use.", "tags":["low HP pinch stat boost", "offense offensive boost"], "threshold":0.25}, "pidgeotite":{"text":"If held by a Pidgeot, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "pikaniumz":{"text":"Pikachu with Volt Tackle can use Catastropika once per battle.", "tags":["defense defensive boost"]}, "pikashuniumz":{"text":"Cap Pikachu with Thunderbolt can use 10,000,000 Volt Thunderbolt once per battle.", "tags":[]}, "pinsirite":{"text":"If held by a Pinsir, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "pixieplate":{"text":"Holder's Fairy-type attacks have 1.2x power. Judgment is Fairy type.", "tags":[]}, "plumefossil":{"text":"Can be revived into Archen.", "tags":[]}, "poisonbarb":{"text":"Holder's Poison-type attacks have 1.2x power.", "tags":[]}, "poisongem":{"text":"Holder's first successful Poison-type attack will have 1.3x power. Single use.", "tags":[]}, "poisoniumz":{"text":"Once per battle, converts a damaging Poison-type move into Acid Downpour, or gives a Poison-type status move its Z-effect.", "tags":[]}, "poisonmemory":{"text":"Holder's Multi-Attack is Poison type. RKS System gives Regenerator and Corrosion.", "tags":[]}, "pokeball":{"text":"A device for catching wild Pokemon. It is designed as a capsule system.", "tags":[]}, "poweranklet":{"text":"Holder's Speed is halved. The Klutz Ability does not ignore this effect.", "tags":[]}, "powerband":{"text":"Holder's Speed is halved. The Klutz Ability does not ignore this effect.", "tags":[]}, "powerbelt":{"text":"Holder's Speed is halved. The Klutz Ability does not ignore this effect.", "tags":[]}, "powerbracer":{"text":"Holder's Speed is halved. The Klutz Ability does not ignore this effect.", "tags":[]}, "powerherb":{"text":"Holder's two-turn moves complete in one turn (except Sky Drop). Single use.", "tags":[]}, "powerlens":{"text":"Holder's Speed is halved. The Klutz Ability does not ignore this effect.", "tags":[]}, "powerweight":{"text":"Holder's Speed is halved. The Klutz Ability does not ignore this effect.", "tags":[]}, "premierball":{"text":"A rare Poke Ball that has been crafted to commemorate an event.", "tags":[]}, "prettyfeather":{"text":"Though this feather is beautiful, it's just a regular feather and has no effect.", "tags":[]}, "primariumz":{"text":"Primarina with Sparkling Aria can use Oceanic Operetta once per battle.", "tags":[]}, "prismscale":{"text":"Evolves Feebas into Milotic when traded.", "tags":["evolution"]}, "protectivepads":{"text":"Holder's moves are protected from adverse contact effects, except Pickpocket.", "tags":[]}, "protector":{"text":"Evolves Rhydon into Rhyperior when traded.", "tags":["evolution"]}, "psychicgem":{"text":"Holder's first successful Psychic-type attack will have 1.3x power. Single use.", "tags":[]}, "psychicmemory":{"text":"Holder's Multi-Attack is Psychic type. RKS System gives Magic Bounce and Magic Guard.", "tags":[]}, "psychiumz":{"text":"Once per battle, converts a damaging Psychic-type move into Shattered Psyche, or gives a Psychic-type status move its Z-effect.", "tags":[]}, "punchingglove":{"text":"Holder's punch-based attacks have 1.4x power and do not make contact.", "tags":[]}, "pyroarite":{"text":"If held by a Pyroar, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "quickball":{"text":"A Poke Ball that provides a better catch rate at the start of a wild encounter.", "tags":[]}, "quickclaw":{"text":"Each turn, holder has a 20% chance to move first in its priority bracket.", "tags":[]}, "quickpowder":{"text":"If held by a Ditto that hasn't Transformed, its Speed is doubled.", "tags":[]}, "raichunitex":{"text":"If held by a Raichu, this item allows it to Mega Evolve into Mega Raichu X in battle.", "tags":["mega evolution transformation", "evolution"]}, "raichunitey":{"text":"If held by a Raichu, this item allows it to Mega Evolve into Mega Raichu Y in battle.", "tags":["mega evolution transformation", "evolution"]}, "rarebone":{"text":"No competitive use other than when used with Fling.", "tags":[]}, "rawstberry":{"text":"Holder is cured if it is burned. Single use.", "tags":["status cure"]}, "razorclaw":{"text":"Holder's critical hit ratio is raised by 1 stage. Evolves Sneasel into Weavile when held and leveled up during the night.", "tags":["evolution"]}, "razorfang":{"text":"Holder's attacks without a chance to make the target flinch gain a 10% chance to make the target flinch. Evolves Gligar into Gliscor when held and leveled up during the night.", "tags":["evolution"]}, "reapercloth":{"text":"Evolves Dusclops into Dusknoir when traded.", "tags":["evolution"]}, "redcard":{"text":"If holder survives a hit, attacker is forced to switch to a random ally. Single use.", "tags":[]}, "redorb":{"text":"If held by a Groudon, this item triggers its Primal Reversion in battle.", "tags":[]}, "repeatball":{"text":"A Poke Ball that works well on Pokemon species that were previously caught.", "tags":[]}, "ribbonsweet":{"text":"Evolves Milcery into Alcremie when held and spun around.", "tags":["evolution"]}, "rindoberry":{"text":"Halves damage taken from a supereffective Grass-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "ringtarget":{"text":"The holder's type immunities granted solely by its typing are negated.", "tags":[]}, "rockgem":{"text":"Holder's first successful Rock-type attack will have 1.3x power. Single use.", "tags":[]}, "rockincense":{"text":"Holder's Rock-type attacks have 1.2x power.", "tags":[]}, "rockiumz":{"text":"Once per battle, converts a damaging Rock-type move into Continental Crush, or gives a Rock-type status move its Z-effect.", "tags":[]}, "rockmemory":{"text":"Holder's Multi-Attack is Rock type. RKS System gives Purifying Salt and Solid Rock.", "tags":[]}, "rockyhelmet":{"text":"If holder is hit by a contact move, the attacker loses 1/6 of its max HP.", "tags":[]}, "roomservice":{"text":"If Trick Room is active, the holder's Speed is lowered by 1 stage. Single use.", "tags":[]}, "rootfossil":{"text":"Can be revived into Lileep.", "tags":[]}, "roseincense":{"text":"Holder's Grass-type attacks have 1.2x power.", "tags":[]}, "roseliberry":{"text":"Halves damage taken from a supereffective Fairy-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "roseradite":{"text":"", "tags":["mega evolution transformation"]}, "rowapberry":{"text":"If holder is hit by a special move, attacker loses 1/8 of its max HP. Single use.", "tags":[]}, "rustedshield":{"text":"If held by a Zamazenta, this item changes its forme to Crowned Shield.", "tags":[]}, "rustedsword":{"text":"If held by a Zacian, this item changes its forme to Crowned Sword.", "tags":[]}, "sablenite":{"text":"If held by a Sableye, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "sachet":{"text":"Evolves Spritzee into Aromatisse when traded.", "tags":["evolution"]}, "safariball":{"text":"A special Poke Ball that is used only in the Safari Zone and Great Marsh.", "tags":[]}, "safetygoggles":{"text":"Holder is immune to powder moves and damage from Sandstorm or Hail.", "tags":[]}, "sailfossil":{"text":"Can be revived into Amaura.", "tags":[]}, "salacberry":{"text":"Raises holder's Speed by 1 stage when at 1/4 max HP or less. Single use.", "tags":["low HP pinch stat boost", "offense offensive boost"], "threshold":0.25}, "salamencite":{"text":"If held by a Salamence, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "sceptilite":{"text":"If held by a Sceptile, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "scizorite":{"text":"If held by a Scizor, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "scolipite":{"text":"If held by a Scolipede, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "scopelens":{"text":"Holder's critical hit ratio is raised by 1 stage.", "tags":[]}, "scovillainite":{"text":"If held by a Scovillain, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "scraftinite":{"text":"If held by a Scrafty, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "seaincense":{"text":"Holder's Water-type attacks have 1.2x power.", "tags":[]}, "sharpbeak":{"text":"Holder's Flying-type attacks have 1.2x power.", "tags":[]}, "bronzongite":{"text":"Allows Bronzong to Mega Evolve into Mega Bronzong.", "tags":["mega evolution transformation", "evolution"]}, "noivernite":{"text":"Allows Noivern to Mega Evolve into Mega Noivern.", "tags":["mega evolution transformation", "evolution"]}, "weavilite":{"text":"Allows Weavile to Mega Evolve into Mega Weavile.", "tags":["mega evolution transformation", "evolution"]}, "dusknoirite":{"text":"Allows Dusknoir to Mega Evolve into Mega Dusknoir.", "tags":["mega evolution transformation", "evolution"]}, "noctowlite":{"text":"Allows Noctowl to Mega Evolve into Mega Noctowl.", "tags":["mega evolution transformation", "evolution"]}, "luxranite":{"text":"Allows Luxray to Mega Evolve into Mega Luxray.", "tags":["mega evolution transformation", "evolution"]}, "breloomite":{"text":"Allows Breloom and Breloom-Rejuv to Mega Evolve into Mega Breloom.", "tags":["mega evolution transformation", "evolution"]}, "sharpedonite":{"text":"If held by a Sharpedo, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "shedshell":{"text":"Holder cannot be prevented from choosing to switch out by any effect.", "tags":[]}, "shellbell":{"text":"After an attack, holder gains 1/8 of the damage in HP dealt to other Pokemon.", "tags":["healing recovery"]}, "shinystone":{"text":"Evolves Togetic into Togekiss, Roselia into Roserade, Minccino into Cinccino, and Floette into Florges when used.", "tags":["mega evolution transformation", "evolution"]}, "shockdrive":{"text":"Holder's Techno Blast is Electric type.", "tags":[]}, "shucaberry":{"text":"Halves damage taken from a supereffective Ground-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "silkscarf":{"text":"Holder's Normal-type attacks have 1.2x power.", "tags":[]}, "silverpowder":{"text":"Holder's Bug-type attacks have 1.2x power.", "tags":[]}, "sitrusberry":{"text":"Restores 1/4 max HP when at 1/2 max HP or less. Single use.", "tags":["healing recovery", "low HP pinch healing"], "threshold":0.5}, "skarmorite":{"text":"If held by a Skarmory, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "skullfossil":{"text":"Can be revived into Cranidos.", "tags":[]}, "skyplate":{"text":"Holder's Flying-type attacks have 1.2x power. Judgment is Flying type.", "tags":[]}, "slowbronite":{"text":"If held by a Slowbro, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "smoothrock":{"text":"Holder's use of Sandstorm lasts 8 turns instead of 5.", "tags":[]}, "snorliumz":{"text":"Snorlax with Giga Impact can use Pulverizing Pancake once per battle.", "tags":[]}, "snowball":{"text":"Raises holder's Attack by 1 if hit by an Ice-type attack. Single use.", "tags":[]}, "softsand":{"text":"Holder's Ground-type attacks have 1.2x power.", "tags":[]}, "solganiumz":{"text":"Solgaleo or Dusk Mane Necrozma with Sunsteel Strike can use Searing Sunraze Smash once per battle.", "tags":[]}, "souldew":{"text":"If held by a Latias/Latios, its Dragon- and Psychic-type moves have 1.2x power.", "tags":[]}, "spelltag":{"text":"Holder's Ghost-type attacks have 1.2x power.", "tags":[]}, "splashplate":{"text":"Holder's Water-type attacks have 1.2x power. Judgment is Water type.", "tags":[]}, "spookyplate":{"text":"Holder's Ghost-type attacks have 1.2x power. Judgment is Ghost type.", "tags":[]}, "sportball":{"text":"A special Poke Ball for the Bug-Catching Contest.", "tags":[]}, "staraptite":{"text":"If held by a Staraptor, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "starfberry":{"text":"Raises a random stat by 2 when at 1/4 max HP or less (not acc/eva). Single use.", "tags":["low HP pinch stat boost", "offense offensive boost"], "threshold":0.25}, "starminite":{"text":"If held by a Starmie, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "amuletcoin":{"text":"In Dragon's Den, the holder cannot be afflicted with a status condition.", "tags":[]}, "steelgem":{"text":"Holder's first successful Steel-type attack will have 1.3x power. Single use.", "tags":[]}, "steeliumz":{"text":"Once per battle, converts a damaging Steel-type move into Corkscrew Crash, or gives a Steel-type status move its Z-effect.", "tags":[]}, "steelixite":{"text":"If held by a Steelix, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "steelmemory":{"text":"Holder's Multi-Attack is Steel type. RKS System gives Sworn Duty and Mirror Armor.", "tags":[]}, "stick":{"text":"If held by a Farfetch’d, its critical hit ratio is raised by 2 stages.", "tags":[]}, "stickybarb":{"text":"Each turn, holder loses 1/8 max HP. An attacker making contact can receive it.", "tags":[]}, "stoneplate":{"text":"Holder's Rock-type attacks have 1.2x power. Judgment is Rock type.", "tags":[]}, "strangeball":{"text":"Placeholder if caught in Poke Ball not in current game.", "tags":[]}, "strawberrysweet":{"text":"Evolves Milcery into Alcremie when held and spun around.", "tags":["evolution"]}, "sunstone":{"text":"Evolves Gloom into Bellossom, Sunkern into Sunflora, Cottonee into Whimsicott, Petilil into Lilligant, and Helioptile into Heliolisk when used.", "tags":["evolution"]}, "swampertite":{"text":"If held by a Swampert, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "sweetapple":{"text":"Evolves Applin into Appletun when used.", "tags":["evolution"]}, "syntheticseed":{"text":"If the terrain is a Synthetic Terrain, boosts the holder in a unique way. Single use.", "tags":["offense offensive boost"]}, "syrupyapple":{"text":"Evolves Applin into Dipplin when used.", "tags":["evolution"]}, "tangaberry":{"text":"Halves damage taken from a supereffective Bug-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "tapuniumz":{"text":"A Tapu with Nature's Madness can use Guardian of Alola once per battle.", "tags":[]}, "tartapple":{"text":"Evolves Applin into Flapple when used.", "tags":["evolution"]}, "tatsugirinite":{"text":"If held by a Tatsugiri, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "telluricseed":{"text":"If the terrain is a Telluric Terrain, boosts the holder in a unique way. Single use.", "tags":["offense offensive boost"]}, "thickclub":{"text":"If held by a Cubone or a Marowak, its Attack is doubled.", "tags":["offense offensive boost"]}, "throatspray":{"text":"Raises holder's Special Attack by 1 stage after it uses a sound move. Single use.", "tags":[]}, "thunderstone":{"text":"Evolves Pikachu into Raichu or Alolan Raichu, Eevee into Jolteon, Eelektrik into Eelektross, and Charjabug into Vikavolt when used.", "tags":["mega evolution transformation", "evolution"]}, "timerball":{"text":"A Poke Ball that becomes better the more turns there are in a battle.", "tags":[]}, "toxicorb":{"text":"At the end of every turn, this item attempts to badly poison the holder.", "tags":[]}, "toxicplate":{"text":"Holder's Poison-type attacks have 1.2x power. Judgment is Poison type.", "tags":[]}, "tr00":{"text":"Teaches certain Pokemon the move Swords Dance. One use.", "tags":[]}, "tr01":{"text":"Teaches certain Pokemon the move Body Slam. One use.", "tags":[]}, "tr02":{"text":"Teaches certain Pokemon the move Flamethrower. One use.", "tags":[]}, "tr03":{"text":"Teaches certain Pokemon the move Hydro Pump. One use.", "tags":[]}, "tr04":{"text":"Teaches certain Pokemon the move Surf. One use.", "tags":[]}, "tr05":{"text":"Teaches certain Pokemon the move Ice Beam. One use.", "tags":[]}, "tr06":{"text":"Teaches certain Pokemon the move Blizzard. One use.", "tags":[]}, "tr07":{"text":"Teaches certain Pokemon the move Low Kick. One use.", "tags":[]}, "tr08":{"text":"Teaches certain Pokemon the move Thunderbolt. One use.", "tags":[]}, "tr09":{"text":"Teaches certain Pokemon the move Thunder. One use.", "tags":[]}, "tr10":{"text":"Teaches certain Pokemon the move Earthquake. One use.", "tags":[]}, "tr11":{"text":"Teaches certain Pokemon the move Psychic. One use.", "tags":[]}, "tr12":{"text":"Teaches certain Pokemon the move Agility. One use.", "tags":[]}, "tr13":{"text":"Teaches certain Pokemon the move Focus Energy. One use.", "tags":[]}, "tr14":{"text":"Teaches certain Pokemon the move Metronome. One use.", "tags":[]}, "tr15":{"text":"Teaches certain Pokemon the move Fire Blast. One use.", "tags":[]}, "tr16":{"text":"Teaches certain Pokemon the move Waterfall. One use.", "tags":[]}, "tr17":{"text":"Teaches certain Pokemon the move Amnesia. One use.", "tags":[]}, "tr18":{"text":"Teaches certain Pokemon the move Leech Life. One use.", "tags":[]}, "tr19":{"text":"Teaches certain Pokemon the move Tri Attack. One use.", "tags":[]}, "tr20":{"text":"Teaches certain Pokemon the move Substitute. One use.", "tags":[]}, "tr21":{"text":"Teaches certain Pokemon the move Reversal. One use.", "tags":[]}, "tr22":{"text":"Teaches certain Pokemon the move Sludge Bomb. One use.", "tags":[]}, "tr23":{"text":"Teaches certain Pokemon the move Spikes. One use.", "tags":[]}, "tr24":{"text":"Teaches certain Pokemon the move Outrage. One use.", "tags":[]}, "tr25":{"text":"Teaches certain Pokemon the move Psyshock. One use.", "tags":[]}, "tr26":{"text":"Teaches certain Pokemon the move Endure. One use.", "tags":[]}, "tr27":{"text":"Teaches certain Pokemon the move Sleep Talk. One use.", "tags":[]}, "tr28":{"text":"Teaches certain Pokemon the move Megahorn. One use.", "tags":[]}, "tr29":{"text":"Teaches certain Pokemon the move Baton Pass. One use.", "tags":[]}, "tr30":{"text":"Teaches certain Pokemon the move Encore. One use.", "tags":[]}, "tr31":{"text":"Teaches certain Pokemon the move Iron Tail. One use.", "tags":[]}, "tr32":{"text":"Teaches certain Pokemon the move Crunch. One use.", "tags":[]}, "tr33":{"text":"Teaches certain Pokemon the move Shadow Ball. One use.", "tags":[]}, "tr34":{"text":"Teaches certain Pokemon the move Future Sight. One use.", "tags":[]}, "tr35":{"text":"Teaches certain Pokemon the move Uproar. One use.", "tags":[]}, "tr36":{"text":"Teaches certain Pokemon the move Heat Wave. One use.", "tags":[]}, "tr37":{"text":"Teaches certain Pokemon the move Taunt. One use.", "tags":[]}, "tr38":{"text":"Teaches certain Pokemon the move Trick. One use.", "tags":[]}, "tr39":{"text":"Teaches certain Pokemon the move Superpower. One use.", "tags":[]}, "tr40":{"text":"Teaches certain Pokemon the move Skill Swap. One use.", "tags":[]}, "tr41":{"text":"Teaches certain Pokemon the move Blaze Kick. One use.", "tags":[]}, "tr42":{"text":"Teaches certain Pokemon the move Hyper Voice. One use.", "tags":[]}, "tr43":{"text":"Teaches certain Pokemon the move Overheat. One use.", "tags":[]}, "tr44":{"text":"Teaches certain Pokemon the move Cosmic Power. One use.", "tags":[]}, "tr45":{"text":"Teaches certain Pokemon the move Muddy Water. One use.", "tags":[]}, "tr46":{"text":"Teaches certain Pokemon the move Iron Defense. One use.", "tags":[]}, "tr47":{"text":"Teaches certain Pokemon the move Dragon Claw. One use.", "tags":[]}, "tr48":{"text":"Teaches certain Pokemon the move Bulk Up. One use.", "tags":[]}, "tr49":{"text":"Teaches certain Pokemon the move Calm Mind. One use.", "tags":[]}, "tr50":{"text":"Teaches certain Pokemon the move Leaf Blade. One use.", "tags":[]}, "tr51":{"text":"Teaches certain Pokemon the move Dragon Dance. One use.", "tags":[]}, "tr52":{"text":"Teaches certain Pokemon the move Gyro Ball. One use.", "tags":[]}, "tr53":{"text":"Teaches certain Pokemon the move Close Combat. One use.", "tags":[]}, "tr54":{"text":"Teaches certain Pokemon the move Toxic Spikes. One use.", "tags":[]}, "tr55":{"text":"Teaches certain Pokemon the move Flare Blitz. One use.", "tags":[]}, "tr56":{"text":"Teaches certain Pokemon the move Aura Sphere. One use.", "tags":[]}, "tr57":{"text":"Teaches certain Pokemon the move Poison Jab. One use.", "tags":[]}, "tr58":{"text":"Teaches certain Pokemon the move Dark Pulse. One use.", "tags":[]}, "tr59":{"text":"Teaches certain Pokemon the move Seed Bomb. One use.", "tags":[]}, "tr60":{"text":"Teaches certain Pokemon the move X-Scissor. One use.", "tags":[]}, "tr61":{"text":"Teaches certain Pokemon the move Bug Buzz. One use.", "tags":[]}, "tr62":{"text":"Teaches certain Pokemon the move Dragon Pulse. One use.", "tags":[]}, "tr63":{"text":"Teaches certain Pokemon the move Power Gem. One use.", "tags":[]}, "tr64":{"text":"Teaches certain Pokemon the move Focus Blast. One use.", "tags":[]}, "tr65":{"text":"Teaches certain Pokemon the move Energy Ball. One use.", "tags":[]}, "tr66":{"text":"Teaches certain Pokemon the move Brave Bird. One use.", "tags":[]}, "tr67":{"text":"Teaches certain Pokemon the move Earth Power. One use.", "tags":[]}, "tr68":{"text":"Teaches certain Pokemon the move Nasty Plot. One use.", "tags":[]}, "tr69":{"text":"Teaches certain Pokemon the move Zen Headbutt. One use.", "tags":[]}, "tr70":{"text":"Teaches certain Pokemon the move Flash Cannon. One use.", "tags":[]}, "tr71":{"text":"Teaches certain Pokemon the move Leaf Storm. One use.", "tags":[]}, "tr72":{"text":"Teaches certain Pokemon the move Power Whip. One use.", "tags":[]}, "tr73":{"text":"Teaches certain Pokemon the move Gunk Shot. One use.", "tags":[]}, "tr74":{"text":"Teaches certain Pokemon the move Iron Head. One use.", "tags":[]}, "tr75":{"text":"Teaches certain Pokemon the move Stone Edge. One use.", "tags":[]}, "tr76":{"text":"Teaches certain Pokemon the move Stealth Rock. One use.", "tags":[]}, "tr77":{"text":"Teaches certain Pokemon the move Grass Knot. One use.", "tags":[]}, "tr78":{"text":"Teaches certain Pokemon the move Sludge Wave. One use.", "tags":[]}, "tr79":{"text":"Teaches certain Pokemon the move Heavy Slam. One use.", "tags":[]}, "tr80":{"text":"Teaches certain Pokemon the move Electro Ball. One use.", "tags":[]}, "tr81":{"text":"Teaches certain Pokemon the move Foul Play. One use.", "tags":[]}, "tr82":{"text":"Teaches certain Pokemon the move Stored Power. One use.", "tags":[]}, "tr83":{"text":"Teaches certain Pokemon the move Ally Switch. One use.", "tags":[]}, "tr84":{"text":"Teaches certain Pokemon the move Scald. One use.", "tags":[]}, "tr85":{"text":"Teaches certain Pokemon the move Work Up. One use.", "tags":[]}, "tr86":{"text":"Teaches certain Pokemon the move Wild Charge. One use.", "tags":[]}, "tr87":{"text":"Teaches certain Pokemon the move Drill Run. One use.", "tags":[]}, "tr88":{"text":"Teaches certain Pokemon the move Heat Crash. One use.", "tags":[]}, "tr89":{"text":"Teaches certain Pokemon the move Hurricane. One use.", "tags":[]}, "tr90":{"text":"Teaches certain Pokemon the move Play Rough. One use.", "tags":[]}, "tr91":{"text":"Teaches certain Pokemon the move Venom Drench. One use.", "tags":[]}, "tr92":{"text":"Teaches certain Pokemon the move Dazzling Gleam. One use.", "tags":[]}, "tr93":{"text":"Teaches certain Pokemon the move Darkest Lariat. One use.", "tags":[]}, "tr94":{"text":"Teaches certain Pokemon the move High Horsepower. One use.", "tags":[]}, "tr95":{"text":"Teaches certain Pokemon the move Throat Chop. One use.", "tags":[]}, "tr96":{"text":"Teaches certain Pokemon the move Pollen Puff. One use.", "tags":[]}, "tr97":{"text":"Teaches certain Pokemon the move Psychic Fangs. One use.", "tags":[]}, "tr98":{"text":"Teaches certain Pokemon the move Liquidation. One use.", "tags":[]}, "tr99":{"text":"Teaches certain Pokemon the move Body Press. One use.", "tags":[]}, "twistedspoon":{"text":"Holder's Psychic-type attacks have 1.2x power.", "tags":[]}, "tyranitarite":{"text":"If held by a Tyranitar, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "typhlosionite":{"text":"Allows Typhlosion and Typhlosion-Hisui to Mega Evolve.", "tags":["mega evolution transformation", "evolution"]}, "ultraball":{"text":"An ultra-performance Ball that provides a higher catch rate than a Great Ball.", "tags":[]}, "ultranecroziumz":{"text":"Dusk Mane or Dawn Wings Necrozma can Ultra Burst; with Photon Geyser, it can use Light That Burns the Sky once per battle.", "tags":[]}, "unremarkableteacup":{"text":"Evolves Poltchageist into Sinistcha when used.", "tags":["evolution"]}, "upgrade":{"text":"Evolves Porygon into Porygon2 when traded.", "tags":["evolution"]}, "utilityumbrella":{"text":"The holder ignores rain- and sun-based effects, including those of its Ability unless it is Orichalcum Pulse or Protosynthesis. Damage and accuracy calculations from attacks used by the holder are affected by rain and sun, but not attacks used against the holder.", "tags":[]}, "venusaurite":{"text":"If held by a Venusaur, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "victreebelite":{"text":"If held by a Victreebel, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "wacanberry":{"text":"Halves damage taken from a supereffective Electric-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "watergem":{"text":"Holder's first successful Water-type attack will have 1.3x power. Single use.", "tags":[]}, "wateriumz":{"text":"Once per battle, converts a damaging Water-type move into Hydro Vortex, or gives a Water-type status move its Z-effect.", "tags":[]}, "watermemory":{"text":"Holder's Multi-Attack is Water type. RKS System gives Swift Swim and Water Veil.", "tags":[]}, "waterstone":{"text":"Evolves Poliwhirl into Poliwrath, Shellder into Cloyster, Staryu into Starmie, Eevee into Vaporeon, Lombre into Ludicolo, and Panpour into Simipour when used.", "tags":["evolution"]}, "waveincense":{"text":"Holder's Water-type attacks have 1.2x power.", "tags":[]}, "weaknesspolicy":{"text":"If holder is hit super effectively, raises Attack, Sp. Atk by 2 stages. Single use.", "tags":[]}, "wellspringmask":{"text":"Ogerpon-Wellspring: 1.2x power attacks; Terastallize to gain Embody Aspect.", "tags":[]}, "whippeddream":{"text":"Evolves Swirlix into Slurpuff when traded.", "tags":["evolution"]}, "whiteherb":{"text":"Restores all lowered stat stages to 0 when one is less than 0. Single use.", "tags":[]}, "widelens":{"text":"The accuracy of attacks by the holder is 1.1x.", "tags":[]}, "wikiberry":{"text":"Restores 1/2 max HP at 1/4 max HP or less; confuses if -SpA Nature. Single use.", "tags":["healing recovery", "low HP pinch healing"], "threshold":0.25}, "wiseglasses":{"text":"Holder's special attacks have 1.1x power.", "tags":[]}, "yacheberry":{"text":"Halves damage taken from a supereffective Ice-type attack. Single use.", "tags":["resistance resist berry defensive"]}, "zapplate":{"text":"Holder's Electric-type attacks have 1.2x power. Judgment is Electric type.", "tags":[]}, "zeraorite":{"text":"If held by a Zeraora, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "zoomlens":{"text":"The accuracy of attacks by the holder is 1.2x if it moves after its target.", "tags":[]}, "zygardite":{"text":"If held by a Zygarde in Complete Forme, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "pinkbow":{"text":"(Gen 2) Holder's Normal-type attacks have 1.1x power.", "tags":[]}, "polkadotbow":{"text":"(Gen 2) Holder's Normal-type attacks have 1.1x power.", "tags":[]}, "crucibellite":{"text":"If held by a Crucibelle, this item allows it to Mega Evolve in battle.", "tags":["mega evolution transformation", "evolution"]}, "vilevial":{"text":"If held by a Venomicon, its Poison- and Flying-type attacks have 1.2x power.", "tags":[]}};
	T.itemData = function () {
		var value = Storage.prefs('itempickertools') || {};
		return {favorites: (value.favorites || []).slice(), recent: (value.recent || []).slice()};
	};
	T.selectItem = function (data, id) {
		id = T.id(id);
		return {favorites: data.favorites.slice(), recent: [id].concat(data.recent.filter(function (x) { return x !== id; })).slice(0, 24)};
	};
	T.starItem = function (data, id) {
		id = T.id(id);
		var favorites = data.favorites.slice(), index = favorites.indexOf(id);
		if (index >= 0) favorites.splice(index, 1); else favorites.push(id);
		return {favorites: favorites, recent: data.recent.slice()};
	};
	T.itemMatches = function (id, query, dex) {
		var item = dex.items.get(id), meta = T.itemMetadata[id] || {};
		var haystack = [item.name, meta.text || item.desc, meta.tags && meta.tags.join(' ')].join(' ').toLowerCase();
		var aliases = {heal: 'healing', recovery: 'healing', recover: 'healing', restore: 'healing', resist: 'resistance', offensive: 'offense', defensive: 'defense', pinchheal: 'pinch healing', pinchhealing: 'pinch healing'};
		return query.toLowerCase().trim().split(/\s+/).every(function (word) {
			var term = aliases[word] || word;
			return term.split(' ').every(function (part) { return haystack.includes(part) || T.id(item.name).includes(T.id(part)); });
		});
	};
	var updateChart = proto.updateChart;
	proto.updateChart = function () {
		var result = updateChart.apply(this, arguments);
		this.$('.teambuilder-results').toggleClass('compact-item-picker', this.curChartType === 'item');
		this.$('.item-picker-tools').remove();
		if (this.curChartType !== 'item' || !this.search || !this.curSet) return result;
		var data = T.itemData(), id = T.id(this.curSet.item), filter = this.search.engine.itemToolFilter || 'all';
		var html = '<div class="item-picker-tools pad"><label>Items <select class="item-tool-filter">';
		['all', 'favorites', 'recent'].forEach(function (mode) { html += '<option value="' + mode + '"' + (mode === filter ? ' selected' : '') + '>' + mode + '</option>'; });
		html += '</select></label> ' + button('starCurrentItem', (data.favorites.includes(id) ? '★ Unstar ' : '☆ Star ') + (this.curSet.item || 'selected item')) + '<small>Search by name or effect · ☆ Favorite</small></div>';
		this.$chart.before(html);
		return result;
	};
	proto.itemToolFilterChange = function (event) {
		if (!this.search) return;
		this.search.engine.itemToolFilter = event.currentTarget.value;
		this.search.engine.results = null;
		this.$('input[name=item]').val('');
		this.search.find('');
	};
	proto.starListedItem = function (id) {
		if (!this.curTeam || !this.curTeam.dex.items.get(id).exists || !this.search) return;
		Storage.prefs('itempickertools', T.starItem(T.itemData(), id));
		this.search.engine.results = null;
		this.updateChart();
		this.search.find(this.$('input[name=item]').val() || '');
	};
	proto.starCurrentItem = function () {
		if (!this.curSet || !this.curTeam.dex.items.get(this.curSet.item).exists) return;
		Storage.prefs('itempickertools', T.starItem(T.itemData(), this.curSet.item));
		this.search.engine.results = null;
		this.updateChart();
		this.search.find(this.$('input[name=item]').val() || '');
	};
	var chartSet = proto.chartSet;
	proto.chartSet = function (value) {
		var isItem = this.curChartName === 'item', result = chartSet.apply(this, arguments);
		if (isItem && this.curSet && this.curTeam.dex.items.get(this.curSet.item).exists) {
			Storage.prefs('itempickertools', T.selectItem(T.itemData(), this.curSet.item));
		}
		return result;
	};
	proto.events['change .item-tool-filter'] = 'itemToolFilterChange';

	T.previewKey = function (set, format) { return JSON.stringify([format, set.species, set.item, set.ability, set.moves, set.gigantamax]); };
	var initialize = proto.initialize;
	proto.initialize = function () {
		this.toolRequests = {};
		this.listenTo(app, 'response:teamtools', this.receiveTeamTools);
		return initialize.apply(this, arguments);
	};
	proto.requestTeamTools = function (payload, callback) {
		if (app.isDisconnected) return callback({error: 'Not checked: server is disconnected.'});
		var id = T.uid(), self = this;
		payload.requestId = id;
		if (!this.toolRequests) this.toolRequests = {};
		this.toolRequests[id] = {callback: callback, timer: setTimeout(function () {
			if (!self.toolRequests[id]) return;
			delete self.toolRequests[id];
			callback({error: 'Not checked: this server did not respond or does not support these team tools.'});
		}, 15000)};
		app.send('/teamtools ' + JSON.stringify(payload));
	};
	proto.receiveTeamTools = function (response) {
		var request = this.toolRequests && this.toolRequests[response.requestId];
		if (!request) return;
		clearTimeout(request.timer);
		delete this.toolRequests[response.requestId];
		request.callback(response);
	};
	proto.currentFormPreview = function (set) {
		var preview = this.formPreview;
		if (!preview || preview.set !== set || preview.key !== T.previewKey(set, this.curTeam.format)) {
			if (preview && preview.set === set) this.formPreview = null;
			return null;
		}
		return preview.options.find(function (option) { return option.id === preview.selected; }) || null;
	};
	var renderBuildSet = proto.renderSet;
	proto.renderSet = function (set, index) {
		var html = renderBuildSet.call(this, set, index);
		if (!set.species) return html;
		this.currentFormPreview(set);
		var preview = this.formPreview;
		var selected = this.currentFormPreview(set);
		var box = '';
		if (preview && preview.set === set) {
			box = '<label class="compact-form-selector" title="Preview only; your saved set stays unchanged">Preview <select class="form-preview-choice" aria-label="Preview battle form"><option value="">Base set</option>';
			preview.options.forEach(function (option) {
				box += '<option value="' + escape(option.id) + '"' + (preview.selected === option.id ? ' selected' : '') + '>' + escape(option.name) + '</option>';
			});
			box += '</select></label>';
			if (preview.error || !preview.options.length) box += '<span class="compact-form-status" role="status">' + escape(preview.error || (preview.note === 'Loading from server…' ? preview.note : 'No available battle forms.')) + '</span>';
		}

		var state = selected ? ' · ' + escape(selected.name) : '';
		if (this.buildUndo && this.buildUndo.team === this.curTeam && this.buildUndo.applied === set) state += ' · Undo available';
		if (selected) {
			var display = T.clone(set); display.species = selected.name; display.ability = selected.ability;
			html = html.replace(/(<div class="setchart" style=")[^"]*/, '$1' + Dex.getTeambuilderSprite(display, this.curTeam.gen));
			html = html.replace(/(<input[^>]*name="ability"[^>]*value=")[^"]*("[^>]*>)/, '$1' + escape(selected.ability) + '$2');
			var abilityHelp = Dex.getAbilityDisplayDetails(this.curTeam.dex.abilities.get(selected.ability), this.curTeam.dex.species.get(selected.name).passives, selected.name);
			html = html.replace(/(<input[^>]*name="ability")([^>]*>)/, function (match, head, tail) { return head + ' readonly title="' + escape(selected.ability + ': ' + (abilityHelp.shortDesc || abilityHelp.desc || '') + ' Return to base to edit.') + '"' + tail.replace('chartinput', ''); });
			html = html.replace(/(<div class="setcell setcell-typeicons">)[\s\S]*?<\/div>/, '$1' + selected.types.map(function (type) { return Dex.getTypeIcon(type); }).join('') + '</div>');
			html = html.replace(/<!-- SET PASSIVES -->[\s\S]*?<!-- END SET PASSIVES -->/, function () { return '<!-- SET PASSIVES -->' + renderStarterPassives(this.curTeam.dex.species.get(selected.name)) + '<!-- END SET PASSIVES -->'; }.bind(this));
		}
		html = html.replace('<!-- SET FORM PREVIEW -->', '');
		return html.replace('<span class="set-tools-state"></span>', '<span class="set-tools-state">' + state + '</span>')
			.replace(/<\/li>$/, '<!-- COMPACT FORM CONTROL -->' + box + '<!-- END COMPACT FORM CONTROL --></li>');
	};
	proto.renderFormStatComparison = function (set, selected) {
		var previewSet = T.clone(set); previewSet.species = selected.name; previewSet.ability = selected.ability;
		var baseStats = Dex.getAbilityFormPreview(previewSet, this.curTeam.dex).baseStats;
		var labels = {hp: 'HP', atk: 'Atk', def: 'Def', spa: 'SpA', spd: 'SpD', spe: 'Spe'};
		var self = this, html = '<table class="form-stat-comparison"><caption>Stats with current EVs, IVs and nature</caption><thead><tr><th>Stat</th><th>Form base</th><th>Base set</th><th>Preview</th><th>Change</th></tr></thead><tbody>';
		Object.keys(labels).forEach(function (stat) {
			var before = getStat.call(self, stat, set), after = getStat.call(self, stat, previewSet), delta = after - before;
			html += '<tr><th>' + labels[stat] + '</th><td>' + baseStats[stat] + '</td><td>' + before + '</td><td><b>' + after + '</b></td><td>' + (delta > 0 ? '+' : '') + delta + '</td></tr>';
		});
		return html + '</tbody></table>';
	};
	proto.toggleFormPreview = function (index) {
		var set = this.curSetList[Number(index)];
		if (!set) return;
		if (this.formPreview && this.formPreview.set === set) return this.closeFormPreview();
		var dex = this.curTeam.dex, options = [], branch = this.rosterBranchSpecies(toID(set.species));
		branch.forEach(function (id) {
			var species = dex.species.get(id);
			if (!species.exists || Dex.isSpeciesHidden(species.id) || species.id === toID(set.species) || (!species.battleOnly && !species.isMega && !/^Mega(?:-|$)/.test(species.forme) && species.forme !== 'Gmax' && !species.requiredItems.length)) return;
			options.push({id: species.id, name: species.name, types: species.types, ability: Dex.getFormAbility(species, set.ability), baseStats: species.baseStats});
		});
		if (!options.length) return this.loadFormPreviews(index);
		var stone = dex.items.get(set.item || '').megaStone;
		if (stone && typeof stone === 'object') stone = stone[set.species];
		var selected = options.find(function (option) { return option.name === stone; }) || (set.gigantamax && options.find(function (option) { return /-Gmax$/.test(option.name); })) || options.find(function (option) { return /-Mega(?:-|$)/.test(option.name); }) || options[0];
		this.formPreview = {set: set, key: T.previewKey(set, this.curTeam.format), options: options, selected: selected.id, local: true, note: 'Preview only. Your saved Pokémon and item stay unchanged; this does not check format legality.'};
		this.update();
	};
	proto.closeFormPreview = function () {
		this.formPreview = null;
		this.update();
		if (this.curChartType === 'stats') this.updateStatForm();
	};
	proto.closeSetTools = function (index, button) {
		index = Number(index);
		var set = this.curSetList[index];
		var panel = button ? $(button).closest('.set-tools-panel')[0] : this.$('li[value="' + index + '"] .set-tools-panel')[0];
		if (!set || !panel || !this.el.contains(panel)) return;
		if (this.openSetTools) this.openSetTools.delete(set);
		if (this.profileAddition && this.profileAddition.set === set) this.profileAddition = null;
		$(panel).find('.profile-add-panel').remove();
		// Invalidate this panel's unfinished preview without changing the current set or saved builds.
		if (this.formPreview && this.formPreview.set === set && !this.formPreview.local && !this.formPreview.options.length) this.formPreview = null;
		panel.open = false;
		var opener = $(panel).children('summary')[0];
		if (opener) opener.focus({preventScroll: true});
	};
	proto.loadFormPreviews = function (index) {
		var self = this, set = this.curSetList[Number(index)], team = this.curTeam;
		if (!set) return;
		var key = T.previewKey(set, team.format);
		this.formPreview = {set: set, key: key, options: [], selected: '', note: 'Loading from server…'};
		var pendingPreview = this.formPreview;
		this.update();
		this.requestTeamTools({action: 'preview', format: team.format, team: Storage.packTeam([T.clone(set)])}, function (response) {
			if (self.curTeam !== team || self.formPreview !== pendingPreview || !self.formPreview || self.formPreview.set !== set || self.formPreview.key !== key || T.previewKey(set, team.format) !== key) return;
			var options = (response.options || []).filter(function (option) {return !Dex.isSpeciesHidden(option.id);});
			self.formPreview = {set: set, key: key, options: options, selected: options.length ? options[0].id : '', note: response.note, error: response.error};
			self.update();
		});
	};
	proto.formPreviewChange = function (event) {
		if (!this.formPreview) return;
		this.formPreview.selected = event.currentTarget.value;
		this.update();
		if (this.curChartType === 'stats') this.updateStatForm();
		var select = this.$('.form-preview-choice:visible')[0];
		if (select) select.focus({preventScroll: true});
	};
	var getStat = proto.getStat;
	proto.getStat = function (stat, set, ev, nature) {
		set = set || this.curSet;
		var base = getStat.call(this, stat, set, ev, nature), selected = set && this.currentFormPreview(set);
		if (!selected) return base;
		var previewSet = T.clone(set);
		previewSet.species = selected.name;
		previewSet.ability = selected.ability;
		return getStat.call(this, stat, previewSet, ev, nature);
	};
	proto.events['change .form-preview-choice'] = 'formPreviewChange';
	proto.events['change .saved-build-choice'] = function (event) {
		this.selectedSavedSets = this.selectedSavedSets || new WeakMap();
		var set = this.curSetList[this.toolsSetIndex(event.currentTarget)];
		if (set) this.selectedSavedSets.set(set, event.currentTarget.value);
		this.refreshSavedSetControls($(event.currentTarget).closest('li'));
	};
	proto.validate = function () {
		if (!this.curTeam || this.validationPending) return;
		if (this.curTeam.teamid && !this.curTeam.loaded) return app.addPopupMessage('Wait for this team to finish downloading, then validate it.');
		this.validationMode = 'single';
		this.validationView = true;
		this.validationSelection = [{localTeam: this.curTeam, name: this.curTeam.name, format: this.curTeam.format, team: Storage.packTeam(Storage.cloneTeam(this.curSetList))}];
		this.runSavedTeamValidation();
	};
	proto.showTeamValidation = function () {
		this.destroySearch();
		if (!this.validationView) {
			this.validationMode = 'batch';
			this.validationResults = null;
			this.validationError = '';
		}
		this.validationView = true;
		var single = this.validationMode === 'single', pending = !!this.validationPending;
		var selection = this.validationSelection || [];
		var html = '<div class="pad team-validation">' + button('back', pending ? 'Cancel check and return' : this.curTeam ? 'Back to team' : 'Back to teams') +
			'<h2>' + (single ? 'Validate team' : 'Validate saved teams') + '</h2><p>' +
			(single ? 'Check this team against its selected format.' : 'Choose up to 12 teams. Each is checked against its own format.') +
			' Your team and builds stay unchanged.</p><div class="validation-choices"' + (single ? ' hidden' : '') + '>';
		Storage.teams.forEach(function (team, index) {
			var format = window.BattleFormats && BattleFormats[team.format];
			html += '<p><label><input type="checkbox" class="validate-team-choice" value="' + index + '"' + (selection.some(function (entry) { return entry.localTeam === team; }) ? ' checked' : '') + (pending ? ' disabled' : '') + ' /> ' + escape(team.name) + ' — ' + escape(format ? format.name : team.format || 'Choose a format first') + '</label></p>';
		});
		html += '</div><button class="button validation-primary" name="' + (single ? 'validate' : 'validateSelectedTeams') + '"' + (pending ? ' disabled' : '') + '>' + (pending ? 'Checking…' : single ? 'Check again' : 'Validate selected teams') + '</button><div class="validation-results" role="status" aria-live="polite" aria-busy="' + pending + '">';
		if (pending) html += '<p>Checking ' + escape(selection.map(function (entry) { return entry.name; }).join(', ')) + ' with the server…</p>';
		if (this.validationError) html += '<p class="validation-error">' + escape(this.validationError) + '</p>';
		if (this.validationResults) this.validationResults.forEach(function (result, resultIndex) {
			var problems = result.problems || [];
			html += '<section class="validation-result ' + (result.status === 'valid' ? 'validation-pass' : 'validation-error') + '"><h3>' + escape(result.name) + ' — ' + escape(result.format || 'No format selected') + '</h3><p><strong>' + escape(result.status === 'valid' ? '✓ Ready for this format' : result.status === 'invalid' ? problems.length + ' issue' + (problems.length === 1 ? '' : 's') + ' to fix' : 'Not checked') + '</strong></p>';
			if (result.permissive) html += '<p>Permissive Custom Game rules: this is not proof of league legality.</p>';
			if (problems.length) html += '<ol class="validation-problems">' + problems.map(function (problem, problemIndex) { return '<li><p>' + escape(problem) + '</p>' + button('jumpValidationProblem', 'Review in team', resultIndex + ':' + problemIndex) + '</li>'; }).join('') + '</ol>';
			html += '</section>';
		});
		html += '</div><p class="validation-scope">Checks the selected format on the connected server. Cross-team budgets and opponent-specific league rules are not checked.</p></div>';
		this.$el.html(html);
	};

	proto.validateSelectedTeams = function () {
		if (this.validationPending) return;
		var self = this, selected = [];
		this.$('.validate-team-choice:checked').each(function () {
			var team = Storage.teams[Number(this.value)];
			selected.push({localTeam: team, name: team.name, format: team.format, team: team === self.curTeam && self.curSetList ? Storage.packTeam(Storage.cloneTeam(self.curSetList)) : team.team});
		});
		if (!selected.length || selected.length > 12) return app.addPopupMessage('Select 1–12 teams.');
		this.validationSelection = selected;
		this.runSavedTeamValidation();
	};
	T.problemLocation = function (problem, sets) {
		var matches = sets.map(function (set, index) { return {set: set, index: index}; }).filter(function (row) {
			return [row.set.name, row.set.species].filter(Boolean).some(function (name) { return problem.startsWith(name + ' ') || problem.startsWith(name + "'") || problem.startsWith(name + ':'); });
		});
		if (matches.length !== 1) return null;
		var row = matches[0], field = 'pokemon';
		if (row.set.ability && problem.includes(row.set.ability)) field = 'ability';
		if (row.set.item && problem.includes(row.set.item)) field = 'item';
		(row.set.moves || []).forEach(function (move, index) { if (problem.includes(move)) field = 'move' + (index + 1); });
		return {index: row.index, field: field};
	};
	proto.jumpValidationProblem = function (key) {
		var parts = key.split(':').map(Number), selection = this.validationSelection && this.validationSelection[parts[0]];
		var result = this.validationResults && this.validationResults[parts[0]];
		if (!selection || !result) return;
		var teamIndex = Storage.teams.indexOf(selection.localTeam);
		if (teamIndex < 0) return app.addPopupMessage('This team has been removed.');
		var problem = result.problems[parts[1]], sets = Storage.unpackTeam(selection.localTeam.team);
		var location = T.problemLocation(problem, sets);
		this.validationView = false; this.toolsView = false; this.profilesView = false; this.edit(teamIndex);
		if (location) { this.selectPokemon(location.index); this.$('input[name="' + location.field + '"]').focus(); }
		var issue = '<div class="pad validation-issue" role="status">' + escape(problem) + '</div>';
		if (location) this.$('input[name="' + location.field + '"]').attr('aria-invalid', 'true').closest('.setchart').after(issue);
		else this.$el.prepend(issue);
	};
	proto.runSavedTeamValidation = function () {
		if (this.validationPending) return;
		var self = this, token = T.uid();
		this.validationToken = token;
		this.validationPending = true;
		this.validationResults = null;
		this.validationError = '';
		this.showTeamValidation();
		this.requestTeamTools({action: 'validate', teams: this.validationSelection.map(function (entry) { return {name: entry.name, format: entry.format, team: entry.team}; })}, function (response) {
			if (self.validationToken !== token) return;
			self.validationPending = false;
			self.validationResults = response.results || null;
			self.validationError = response.error ? 'Could not check this team. ' + response.error.replace(/^Not checked: /, '') : '';
			if (self.validationView) self.showTeamValidation();
		});
	};
	var toolsUpdate = proto.update;
	proto.update = function () {
		if (this.validationView) return this.showTeamValidation();
		var result = toolsUpdate.apply(this, arguments);
		if (!this.curTeam && !this.toolsView && !this.profilesView && !this.$('.batch-validation-button').length) {
			this.$('.teamlist').before('<p class="batch-validation-button">' + button('showTeamValidation', 'Validate saved teams') + '</p>');
		}
		return result;
	};
	var toolsBack = proto.back;
	proto.back = function () {
		if (this.validationView) { this.validationToken = null; this.validationPending = false; this.validationView = false; return this.update(); }
		return toolsBack.apply(this, arguments);
	};

	var previewChartSet = proto.chartSet;
	proto.chartSet = function () {
		var preview = this.formPreview, result = previewChartSet.apply(this, arguments);
		if (preview && (!this.formPreview || preview.key !== T.previewKey(this.curSet, this.curTeam.format))) {
			this.formPreview = null;
			this.$('.form-preview-tools').html('<div class="set-tools-row"><span class="set-tools-label">Forms</span><div class="set-tools-controls">' + button('loadFormPreviews', 'Preview battle forms', this.curSetLoc) + '</div></div>');
			this.updateStatGraph();
		}
		return result;
	};

	T.profileChanges = function (before, after, profile, dex) {
		var html = '<table class="profile-change-table"><thead><tr><th>Pokémon</th><th>Nickname</th><th>Shiny</th><th>Result</th></tr></thead><tbody>';
		before.forEach(function (set, i) {
			if (!set.species) return;
			var next = after[i], mapped = T.nickname(set, profile, dex);
			var reason = next.name !== set.name ? 'Name updated' : !mapped ? 'No matching nickname' : next.name === mapped ? 'Name already matches' : 'Existing nickname kept';
			html += '<tr><th>' + escape(set.species) + '</th><td>' + escape(set.name || set.species) + ' → ' + escape(next.name || next.species) + '</td><td>' + (set.shiny ? 'Yes' : 'No') + ' → ' + (next.shiny ? 'Yes' : 'No') + '</td><td>' + reason + '</td></tr>';
		});
		return html + '</tbody></table>';
	};
	proto.refreshSavedSetControls = function (row) {
		var id = row.find('.saved-build-choice').val(), data = this.toolsData(true);
		var entry = data.builds.find(function (b) { return b.id === id; });
		row.find('[name=applySavedBuild], [name=updateSavedBuild]').prop('disabled', !entry).attr('title', entry ? '' : 'Choose a saved set first');
		row.find('[name=updateSavedBuild]').text(entry ? 'Overwrite “' + entry.name + '”' : 'Overwrite saved set');
	};
	proto.refreshLibraryControls = function () {
		var data = this.toolsData(true), self = this;
		this.$('.library-sets').prop('open', this.librarySection === 'sets').toggle(this.librarySection === 'sets');
		this.$('.local-tools-manager').toggleClass('gender-names-enabled', !!this.$('.nickname-gendered').prop('checked'));
		var full = this.curTeam && this.curSetList && this.curSetList.filter(function (set) {return set.species;}).length >= (this.curTeam.capacity || 6);
		this.$('#library-team-context').text(!this.curTeam ? 'Open a team in the builder to add a set or preview a replacement.' : this.curSet ? 'Team: ' + this.curTeam.name + '. Replacement of ' + this.curSet.species + ' always opens a preview.' : full ? 'Team: ' + this.curTeam.name + ' is full. Select a Pokémon in the builder to replace it.' : 'Team: ' + this.curTeam.name + '. Add a set, or select a Pokémon in the builder to replace it.');
		this.$('.library-preview-context').text(this.curTeam ? 'For ' + this.curTeam.name : 'Open a team in the builder to preview changes.');
		this.$('.library-names').toggle(this.librarySection !== 'sets');
		this.$('.library-tabs [value]').attr('aria-pressed', 'false').filter('[value=' + (this.librarySection || 'names') + ']').attr('aria-pressed', 'true');
		this.$('[name=applyNicknameToTeam]').prop('disabled', !data.selectedNickname || !this.curTeam).attr('title', !this.curTeam ? 'Open a team first' : !data.selectedNickname ? 'Choose a nickname profile first' : '');
		this.$('[name=addTeamNicknameRows]').prop('disabled', !this.curTeam).attr('title', this.curTeam ? '' : 'Open a team in the builder first');
		this.$('[name=addLibraryBuild]').prop('disabled', !this.curTeam || !this.curSetList || this.curSetList.filter(function (s) { return s.species; }).length >= (this.curTeam.capacity || 6)).attr('title', 'Requires an open team with an empty slot');
		this.$('[name=replaceLibraryBuild]').prop('disabled', !this.curSet).text('Preview replacement').attr('title', this.curSet ? 'Preview changes to ' + this.curSet.species : 'Select a Pokémon in the builder first').attr('aria-describedby', 'library-team-context');
		this.$('[name=addLibraryBuild]').attr('aria-describedby', 'library-team-context');
		this.$('.nickname-gender').prop('disabled', !this.$('.nickname-gendered').prop('checked')).attr('title', 'Enable gender-specific nicknames to edit');
		this.$('.saved-build-choice').each(function () { self.refreshSavedSetControls($(this).closest('li')); });
		this.$('.library-undo').remove();
		if (this.libraryUndo) this.$('.local-tools-manager').first().prepend('<p class="library-undo" role="status">' + (this.libraryUndo.overwrite ? 'Saved set updated. ' : 'Entry removed. ') + button('undoLibraryChange', 'Undo') + button('dismissLibraryUndo', 'Dismiss') + '</p>');
	};
	var rosterLibraryView = proto.showRosterProfiles;
	proto.showRosterProfiles = function () {
		this.destroySearch(); this.toolsView = false; this.profilesView = true; this.librarySection = 'lists'; this.rosterImportPreview = null;
		this.$el.html('<div class="pad roster-page local-tools-manager library-clean">' + T.libraryHeader('lists') + '<section class="tools-panel library-lists"><header class="library-section-heading"><div><h3>Pokémon lists</h3><p>Keep a shortlist for the Pokémon picker.</p></div><span class="library-saved-badge">Saves automatically</span></header>' + this.renderRosterProfiles() + '<details class="library-secondary roster-import-section"><summary>Import a Pokémon list</summary><p class="tools-note">One Pokémon per line. Base species include their Mega and Gmax forms.</p><label>New list name<input class="textbox roster-import-name" placeholder="Or use a # header in your list" maxlength="80" /></label><textarea class="textbox roster-import-text" rows="5" aria-label="Pokémon list" placeholder="# My team shortlist&#10;Charizard&#10;Venusaur"></textarea><div class="library-actions">' + button('previewRosterImport', 'Preview new list', 'new') + button('previewRosterImport', 'Preview additions', 'add') + '</div><details class="library-secondary"><summary>Replace this list</summary><p class="tools-note">Review the preview before replacing any entries.</p>' + button('previewRosterImport', 'Preview replacement', 'replace') + '</details><p class="library-list-import-hint tools-note"></p><div class="roster-import-preview" aria-live="polite"></div></details></section></div>');
		var selected = this.rosterData().selected;
		this.$('[name=previewRosterImport][value=add], [name=previewRosterImport][value=replace]').prop('disabled', !selected).attr('title', selected ? '' : 'Choose a list first');
		this.$('.library-list-import-hint').text(selected ? 'Imports only change this list after you confirm the preview.' : 'Choose a list above to add or replace entries; a new list can be created from an import.');
		this.restoreLibraryView();
	};
	proto.openRosterManager = function () { this.saveNicknameDraft(); this.toolsView = false; this.showRosterProfiles(); };
	proto.libraryTab = function (section) {
		if (!['names', 'sets', 'lists'].includes(section)) return;
		this.captureLibraryView(); this.saveNicknameDraft(); this.pendingProfileApply = null;
		if (section === 'lists') this.openRosterManager();
		else {this.profilesView = false; this.librarySection = section; this.showToolsManager();}
		var tab = this.$('.library-tabs [value="' + section + '"]')[0]; if (tab) tab.focus({preventScroll:true});
	};
	// Groups remain live lists; only entered nicknames are saved in the name profile.
	T.nicknameGroupOptions = function (lists) {
		if (!lists.length) return '';
		return '<label class="nickname-group-filter">Group<select class="nickname-group-choice" aria-label="Name Pokémon from a group"><option value="">All entries</option>' + lists.map(function (list) {
			return '<option value="' + escape(list.id) + '">' + escape(list.name) + '</option>';
		}).join('') + '</select></label>';
	};
	T.nicknameEditorRows = function (room) {
		var rows = [];
		room.$('.nickname-row').not('.nickname-head').each(function () {
			var row = $(this), name = String(row.find('.nickname-value').val());
			if (this.getAttribute && this.getAttribute('data-group-entry') && !name.trim()) return;
			rows.push([String(row.find('.nickname-species').val()), name, String(row.find('.nickname-gender').val() || '')]);
		});
		return rows;
	};
	proto.nicknameGroupProfile = function () {
		var id = this.$('.nickname-group-choice').val();
		return this.rosterData ? this.rosterData().profiles.find(function (list) {return list.id === id;}) || null : null;
	};
	proto.refreshNicknameGroup = function () {
		if (!this.$('.nickname-rows').length) return;
		var group = this.nicknameGroupProfile(), ids = new Set(), defaults = new Set(), self = this;
		if (!group) this.$('.nickname-group-choice').val('');
		this.$('.nickname-row[data-group-entry]').each(function () {
			var row = $(this);
			if (!String(row.find('.nickname-value').val()).trim()) row.remove();
			else row.removeAttr('data-group-entry').find('.nickname-species').prop('readOnly', false);
		});
		this.$('.nickname-row [name=removeNicknameRow]').text('Remove').removeAttr('title');
		this.$('.nickname-row').not('.nickname-head').each(function () {
			var row = $(this);
			if (!row.find('.nickname-gender').val()) defaults.add(T.id(row.find('.nickname-species').val()));
		});
		(group ? group.species : []).forEach(function (id) {
			var species = Dex.species.get(id);
			if (!species.exists || Dex.isSpeciesHidden(species.id) || ids.has(species.id)) return;
			ids.add(species.id);
			if (!defaults.has(species.id)) self.$('.nickname-rows').append(T.nicknameRow(species.name, ''));
		});
		this.$('.nickname-row').not('.nickname-head').each(function () {
			var row = $(this);
			if (!ids.has(T.id(row.find('.nickname-species').val()))) return;
			row.removeAttr('data-new-member').attr('data-group-entry', 'true').find('.nickname-species').prop('readOnly', true);
			row.find('[name=removeNicknameRow]').text('Clear').attr('title', 'Clear this nickname; keep the group');
		});
		this.$('.nickname-gender').prop('disabled', !this.$('.nickname-gendered').prop('checked'));
		this.$('[name=addNicknameRow]').prop('disabled', false).attr('title', 'Add a Pokémon and nickname together');
		this.$('[name=addTeamNicknameRows]').prop('disabled', !!group || !this.curTeam).attr('title', group ? 'Choose All entries to add team Pokémon' : this.curTeam ? '' : 'Open a team in the builder first');
		this.filterNicknameRows();
	};
	proto.nicknameGroupChange = function () {
		this.saveNicknameDraft(); this.refreshNicknameGroup(); this.captureLibraryView();
	};
	proto.events['change .nickname-group-choice'] = 'nicknameGroupChange';
	proto.filterNicknameRows = function () {
		var query = String(this.$('.nickname-search').val() || '').trim().toLowerCase(), teamOnly = this.$('.nickname-team-only').prop('checked');
		var unnamed = this.$('.nickname-unnamed').prop('checked'), others = this.$('.profile-other-names').prop('checked');
		var ids = new Set((this.curSetList || []).map(function (s) { return T.id(s.species); }));
		var group = this.nicknameGroupProfile ? this.nicknameGroupProfile() : null, members = new Set(group ? group.species.map(T.id) : []);
		this.$('.nickname-row').not('.nickname-head').each(function () {
			var row = $(this), species = String(row.find('.nickname-species').val()), name = String(row.find('.nickname-value').val());
			var newMember = row.attr('data-new-member') || (!species.trim() && !query && !teamOnly && !unnamed);
			var match = species.trim() && (species + ' ' + name).toLowerCase().includes(query) &&
				(!teamOnly || ids.has(T.id(species))) && (!unnamed || !name.trim()) &&
				(others || !group || members.has(T.id(species)));
			row.toggle(!Dex.isSpeciesHidden(species) && !!(newMember || match));
		});
	};
	proto.addTeamNicknameRows = function () {
		var ids = new Set(), self = this;
		this.$('.nickname-species').each(function () { ids.add(T.id($(this).val())); });
		(this.curSetList || []).forEach(function (set) {
			if (!set.species || ids.has(T.id(set.species))) return;
			ids.add(T.id(set.species)); self.$('.nickname-rows').append(T.nicknameRow(set.species, set.name || ''));
		});
		this.saveNicknameDraft(); this.refreshLibraryControls(); this.filterNicknameRows();
	};
	proto.undoLibraryChange = function () {
		var undo = this.libraryUndo; if (!undo || !undo.entry) return;
		var data = this.toolsData(), index = data[undo.field].findIndex(function (e) { return e.id === undo.entry.id; });
		if (!T.canUndoLibrary(undo, index < 0 ? null : data[undo.field][index])) return app.addPopupMessage('This library entry changed afterward. Undo would overwrite newer edits.');
		if (index >= 0) data[undo.field][index] = undo.entry; else data[undo.field].push(undo.entry);
		if (undo.selected === undo.entry.id) data.selectedNickname = undo.selected;
		this.saveToolsData(data); this.libraryUndo = null; this.update();
	};
	proto.readToolsBackup = function (event) {
		var file = event.currentTarget.files[0], self = this, token = T.uid();
		this.libraryImportToken = token; this.pendingLibraryImport = null; this.$('.library-import-preview').remove();
		if (!file) return;
		var reader = new FileReader(); reader.onload = function () {
			if (self.libraryImportToken !== token) return;
			try {
				var incoming = T.parse(String(reader.result)); self.pendingLibraryImport = incoming;
				self.$('.library-import-preview').remove();
				self.$('.library-backup').append('<div class="library-import-preview"><b>' + escape(file.name) + '</b>: Import ' + incoming.builds.length + ' saved sets and ' + incoming.nicknames.length + ' nickname profiles as new copies? ' + button('confirmLibraryImport', 'Import copies') + button('cancelLibraryImport', 'Cancel') + '</div>');
			} catch (err) { app.addPopupMessage(err.message); }
		}; reader.onerror = function () { app.addPopupMessage('Could not read this backup.'); }; reader.readAsText(file);
	};
	proto.confirmLibraryImport = function () {
		if (!this.pendingLibraryImport) return; this.saveNicknameDraft(); var data = this.toolsData();
		data.builds = data.builds.concat(this.pendingLibraryImport.builds); data.nicknames = data.nicknames.concat(this.pendingLibraryImport.nicknames);
		this.saveToolsData(data); this.pendingLibraryImport = null; this.showToolsManager();
	};
	proto.cancelLibraryImport = function () { this.libraryImportToken = null; this.pendingLibraryImport = null; this.$('.library-import-preview').remove(); };
	proto.returnBasePreview = function () { this.closeFormPreview(); };
	proto.events['input .nickname-search'] = 'filterNicknameRows';
	proto.events['change .nickname-team-only'] = 'filterNicknameRows';
	proto.events['change .tools-backup-file'] = 'readToolsBackup';
	var saveDraftWithControls = proto.saveNicknameDraft;
	proto.saveNicknameDraft = function () { var result = saveDraftWithControls.apply(this, arguments); if (this.toolsView) {this.$('.nickname-gender').prop('disabled', !this.$('.nickname-gendered').prop('checked')); this.$('.local-tools-manager').toggleClass('gender-names-enabled', !!this.$('.nickname-gendered').prop('checked'));} return result; };
	var updateLibraryControls = proto.update;
	proto.update = function () { var result = updateLibraryControls.apply(this, arguments); if (!this.toolsView && !this.profilesView) this.refreshLibraryControls(); return result; };

	T.nonemptyNicknameRows = function (rows) { return rows.filter(function (row) { return row[0].trim() || row[1].trim(); }); };
	T.canUndoLibrary = function (undo, current) {
		return undo.overwrite ? !!undo.after && JSON.stringify(current) === JSON.stringify(undo.after) : !current;
	};
	proto.captureLibraryView = function () {
		if (this.profilesView) {this.libraryListView = {scroll:this.$el.scrollTop(), name:this.$('.roster-import-name').val(), text:this.$('.roster-import-text').val(), query:this.$('.roster-species-search').val(), importOpen:this.$('.roster-import-section').prop('open')}; return;}
		if (!this.toolsView || !this.$('.local-tools-manager').length) return;
		this.libraryViews = this.libraryViews || {};
		this.libraryViews[this.librarySection || 'names'] = {scroll:this.$el.scrollTop(), search:this.$('.build-library-search').val(), names:this.$('.nickname-search').val(), teamOnly:this.$('.nickname-team-only').prop('checked'), group:this.$('.nickname-group-choice').val() || '', rowsScroll:this.$('.nickname-rows').scrollTop(), replace:this.$('.nickname-replace').prop('checked')};
		var draft = this.libraryInputDraft || (this.libraryInputDraft = {paste:{}}), id = this.toolsData(true).selectedNickname;
		draft.importName = this.$('.imported-build-name').val(); draft.importSets = this.$('.imported-build-sets').val();
		if (this.$('.nickname-paste').length) draft.paste[id] = this.$('.nickname-paste').val();
		draft.importOpen = this.$('.imported-build-sets').closest('details').prop('open');
		draft.backupOpen = this.$('.library-backup').prop('open');
		if (this.libraryTransferDirty) draft.transfer = this.$('.tools-transfer').val();
	};
	proto.restoreLibraryView = function () {
		if (this.profilesView) {var list = this.libraryListView; if (!list) return; this.$('.roster-import-name').val(list.name || ''); this.$('.roster-import-text').val(list.text || ''); this.$('.roster-species-search').val(list.query || ''); this.$('.roster-import-section').prop('open', !!list.importOpen); this.searchRosterSpecies(); this.$el.scrollTop(list.scroll || 0); return;}
		var draft = this.libraryInputDraft, state = this.libraryViews && this.libraryViews[this.librarySection || 'names'];
		if (draft) {this.$('.imported-build-name').val(draft.importName || ''); this.$('.imported-build-sets').val(draft.importSets || ''); this.$('.nickname-paste').val(draft.paste[this.toolsData(true).selectedNickname] || ''); this.$('.imported-build-sets').closest('details').prop('open', !!draft.importOpen); this.$('.library-backup').prop('open', !!draft.backupOpen); if (draft.transfer !== undefined) {this.$('.tools-transfer').val(draft.transfer); this.libraryTransferDirty = true;}}
		if (!state) {if (this.refreshNicknameGroup) this.refreshNicknameGroup(); return;}
		this.$('.build-library-search').val(state.search || ''); this.filterSavedBuilds({currentTarget:{value:state.search || ''}});
		this.$('.nickname-search').val(state.names || ''); this.$('.nickname-team-only').prop('checked', !!state.teamOnly);
		this.$('.nickname-group-choice').val(state.group || '');
		if (this.refreshNicknameGroup) this.refreshNicknameGroup();
		this.filterNicknameRows();
		this.$('.nickname-replace').prop('checked', !!state.replace); this.$('.nickname-rows').scrollTop(state.rowsScroll || 0); this.$el.scrollTop(state.scroll || 0);
	};
	proto.showAbilityPickerDetails = function (event) {
		event.preventDefault(); event.stopPropagation();
		var button = $(event.currentTarget);
		var title = button.attr('data-name'), summary = button.attr('data-summary');
		var description = button.attr('data-description') || '';
		var guide = button.attr('data-guide');
		var abilityRow = button.closest('.abilityresult').length;
		if (!title || !summary) return app.addPopupMessage(description);
		var rules = description.split('\n').map(function (line) {
			return line.replace(/^• /, '').trim();
		}).filter(function (line) {
			return line && line !== summary && line !== 'Includes: ' + summary.replace(/\.$/, '');
		});
		app.addPopup(Popup.extend({
			initialize: function () {
				this.type = 'semimodal';
				var box = $('<div class="effect-reader"></div>').appendTo(this.$el);
				$('<h3></h3>').text(title).appendTo(box);
				$('<p></p>').text(summary).appendTo(box);
				if (guide) {
					var points = $('<ul></ul>').appendTo(box);
					guide.split('\n').forEach(function (line) { $('<li></li>').text(line).appendTo(points); });
				}
				if (rules.length) {
					var list = $('<ul></ul>');
					rules.forEach(function (line) { $('<li></li>').text(line).appendTo(list); });
					if (guide || rules.length > (abilityRow ? 3 : 4) || description.length > (abilityRow ? 240 : 360)) {
						box.append($('<details><summary>Full rules</summary></details>').append(list));
					} else {
						box.append(list);
					}
				}
				this.$el.append('<p class="buttonbar"><button type="button" name="close" class="button autofocus">Close</button></p>');
			},
		}));
	};
	proto.events['click .ability-picker-info'] = 'showAbilityPickerDetails';

	T.buildResult = function (before, saved, keepAppearance) {
		var result = T.cleanSet(saved);
		if (keepAppearance) ['name', 'shiny', 'gender'].forEach(function (key) {
			if (before[key] === undefined) delete result[key]; else result[key] = T.clone(before[key]);
		});
		return result;
	};
	T.setDifference = function (before, after) {
		before = T.cleanSet(before); after = T.cleanSet(after);
		return Object.keys(Object.assign({}, before, after)).filter(function (key) { return JSON.stringify(before[key]) !== JSON.stringify(after[key]); }).map(function (key) { return {key: key, before: before[key], after: after[key]}; });
	};
	T.setSearchText = function (set) { return [set.species, set.name, set.item, set.ability].concat(set.moves || []).join(' ').toLowerCase(); };
	proto.calculateSetAs = function (value) {
		var parts = value.split(':'), set = this.curSetList[Number(parts[0])]; if (!set) return;
		app.pendingCalculatorSet = {slot: Number(parts[1]), set: T.cleanSet(set)};
		app.rooms[''].customCalculator();
		var calc = app.rooms.calculator; if (calc && calc.metadata) calc.acceptTeamBuilderSet();
	};
	proto.applySavedBuild = function (value, btn) {
		var index = this.toolsSetIndex(btn), id = $(btn).closest('li').find('.saved-build-choice').val();
		var build = this.toolsData(true).builds.find(function (b) { return b.id === id; }); if (!build) return;
		this.openBuildComparison(index, build);
	};
	proto.openBuildComparison = function (index, build) {
		if (Dex.isSpeciesHidden(build.set.species)) return app.addPopupMessage('This Pokémon is unavailable in the selected format.');
		var set = this.curSetList[index]; if (!set) return;
		this.pendingBuildComparison = {team: this.curTeam, index: index, set: set, before: T.clone(set), build: T.clone(build)};
		this.renderBuildComparison(true);
	};
	proto.renderBuildComparison = function (keepAppearance) {
		var pending = this.pendingBuildComparison; if (!pending) return;
		var build = pending.build;
		var labels = {species: 'Pokémon', item: 'Item', ability: 'Ability', moves: 'Moves', nature: 'Nature', evs: 'EVs', ivs: 'IVs', level: 'Level', teraType: 'Tera type', name: 'Nickname', shiny: 'Shiny', gender: 'Gender', happiness: 'Happiness', hpType: 'Hidden Power type', pokeball: 'Poké Ball', gigantamax: 'Gigantamax', dynamaxLevel: 'Dynamax level'};
		var rows = T.setDifference(pending.before, T.buildResult(pending.before, build.set, keepAppearance)).map(function (row) {
			function format(value) { return value === undefined ? 'Default' : typeof value === 'object' ? JSON.stringify(value) : typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value); }
			return '<tr><th>' + escape(labels[row.key] || row.key) + '</th><td>' + escape(format(row.before)) + '</td><td>' + escape(format(row.after)) + '</td></tr>';
		}).join('');
		this.$('.build-comparison').remove();
		this.$el.append('<div class="pad profile-apply-preview build-comparison" role="dialog" aria-label="Compare saved set" tabindex="-1"><b>Load “' + escape(build.name) + '”</b><table class="profile-change-table"><tr><th>Changes</th><th>Current</th><th>After loading</th></tr>' + rows + '</table>' + (!rows ? '<p>No changes with these options.</p>' : '') + '<label><input type="checkbox" class="keep-build-appearance"' + (keepAppearance ? ' checked' : '') + ' /> Keep current nickname, shiny and gender</label><div class="profile-confirm-actions">' + button('confirmBuildComparison', 'Load set') + button('cancelBuildComparison', 'Cancel') + '</div></div>');
		this.$('.build-comparison').focus();
	};
	proto.changeBuildAppearance = function (event) {
		this.renderBuildComparison(!!event.currentTarget.checked);
		this.$('.keep-build-appearance').focus();
	};
	proto.events['change .keep-build-appearance'] = 'changeBuildAppearance';
	proto.confirmBuildComparison = function () {
		var pending = this.pendingBuildComparison; if (!pending) return;
		var build = this.toolsData(true).builds.find(function (b) { return b.id === pending.build.id; });
		if (pending.team !== this.curTeam || pending.set !== this.curSetList[pending.index] || JSON.stringify(pending.before) !== JSON.stringify(this.curSetList[pending.index]) || JSON.stringify(build) !== JSON.stringify(pending.build)) return app.addPopupMessage('The set changed. Open the comparison again.');
		var keepAppearance = !!this.$('.keep-build-appearance').prop('checked');
		try { this.loadSavedBuildNow(pending.index, pending.build, keepAppearance); } finally { this.cancelBuildComparison(); }
	};
	proto.cancelBuildComparison = function () { this.pendingBuildComparison = null; this.$('.build-comparison').remove(); };
	proto.filterCurrentTeam = function (event) {
		this.currentTeamSearch = event.currentTarget.value;
		var self = this, query = this.currentTeamSearch.trim().toLowerCase();
		this.$('.teamchart > li[value]').each(function () { var set = self.curSetList[Number($(this).attr('value'))]; $(this).toggle(!set || T.setSearchText(set).includes(query)); });
	};
	proto.clearAllPickerFilters = function () {
		var data = this.rosterData(); data.enabled = false; this.saveRosterProfiles(data); this.resetPokemonPickerFilters();
	};
	var pickerStatusWithHint = proto.updatePokemonPickerStatus;
	proto.updatePokemonPickerStatus = function (rows) {
		var count = pickerStatusWithHint.call(this, rows); this.$('.picker-empty-hint').remove();
		if (!count && this.curChartType === 'pokemon') {
			var lists = this.rosterData(), selected = lists.enabled && lists.profiles.find(function (p) {return p.id === lists.selected;});
			var emptyGroup = selected && !selected.species.length;
			this.$('.pokemon-picker-filters').after('<div class="pad picker-empty-hint">' + (emptyGroup ? escape(selected.name) + ' has no Pokémon members yet. Save nicknames with “Add Pokémon” enabled, or add members in Profiles. ' + button('showRosterProfiles', 'Add Pokémon & names') + ' ' : selected ? 'No matching Pokémon in the ' + escape(selected.name) + ' list with these filters. ' : 'No Pokémon match this search and the active filters. ') + button('clearAllPickerFilters', 'Clear filters') + ' <small>Your search text stays unchanged; format restrictions still apply.</small></div>');
		}
		return count;
	};
	var selectWithUndo = proto.chartSet;
	proto.chartSet = function (value, next) {
		var team = this.curTeam, index = this.curSetLoc, field = this.curChartName, before = this.curSet && T.clone(this.curSet);
		var result = selectWithUndo.apply(this, arguments);
		if (before && /^(pokemon|move[1-4])$/.test(field) && JSON.stringify(before) !== JSON.stringify(this.curSetList[index])) {
			this.selectionUndo = {team: team, index: index, before: before, after: T.clone(this.curSetList[index])}; this.showSelectionUndo();
		}
		if (next && this.curSet && this.curSet.species) {
			// Only advance to EVs when completing a new moveset, never while revising one.
			if (field === 'move4' && before && !(before.moves && before.moves[3]) &&
				this.curSet.moves && this.curSet.moves.filter(Boolean).length === 4) {
				this.stats();
				var form = this.$('.statform')[0];
				if (form) {
					form.tabIndex = -1;
					form.focus({preventScroll: true});
					form.scrollIntoView({block: 'start', behavior: 'auto'});
				}
			} else if (/^(pokemon|move[1-4])$/.test(field)) this.returnToPokemonEditor(true);
		}
		return result;
	};
	proto.showSelectionUndo = function () {
		this.$('.selection-undo').remove(); if (!this.selectionUndo || this.selectionUndo.team !== this.curTeam) return;
		this.$('.teamchartbox').first().append('<div class="selection-undo" role="status">Selection changed. ' + button('undoSelection', 'Undo selection') + button('dismissSelectionUndo', 'Dismiss') + '</div>');
	};
	proto.dismissSelectionUndo = function () { this.selectionUndo = null; this.$('.selection-undo').remove(); };
	proto.undoSelection = function () {
		var undo = this.selectionUndo; if (!undo || undo.team !== this.curTeam) return;
		if (JSON.stringify(this.curSetList[undo.index]) !== JSON.stringify(undo.after)) return app.addPopupMessage('This Pokémon changed afterward. Undo would overwrite those edits.');
		this.curSetList[undo.index] = T.clone(undo.before); if (this.curSetLoc === undo.index) this.curSet = this.curSetList[undo.index];
		this.selectionUndo = null; this.toolsCommit();
	};
	var easyUpdate = proto.update;
	proto.update = function () {
		var result = easyUpdate.apply(this, arguments);
		if (this.curTeam && !this.curSet && !this.toolsView && !this.profilesView && !this.validationView && !this.exportMode) {
			this.$('.team-search-controls').remove(); this.$('.teamchart').first().before('<label class="team-search-controls">Find on this team <input type="search" class="textbox current-team-search" placeholder="Pokémon, nickname, move, item or ability" value="' + escape(this.currentTeamSearch || '') + '" /></label>');
			this.filterCurrentTeam({currentTarget: {value: this.currentTeamSearch || ''}});
		}
		this.showSelectionUndo(); return result;
	};
	var easyBlur = proto.blur, easyFocus = proto.focus;
	proto.editorScrollView = function () {
		return [this.curTeam, this.curSet, this.profilesView, this.librarySection, this.exportMode];
	};
	proto.blur = function () {
		this.editorScroll = this.$el.scrollTop();
		this.editorScrollContext = this.editorScrollView();
		if (easyBlur) return easyBlur.apply(this, arguments);
	};
	proto.focus = function () {
		var result = easyFocus && easyFocus.apply(this, arguments);
		var view = this.editorScrollView();
		if (this.editorScrollContext && view.every(function (value, index) {
			return value === this.editorScrollContext[index];
		}, this)) this.$el.scrollTop(this.editorScroll);
		this.editorScrollContext = null;
		return result;
	};
	proto.events['input .current-team-search'] = 'filterCurrentTeam';

	// Direct additions use the existing species-list profiles, not saved builds.
	proto.removeSetFromProfile = function (index) { this.addSetToProfile(index, true); };
	proto.addSetToProfile = function (index, remove) {
		index = Number(index);
		var set = this.curSetList && this.curSetList[index];
		if (!this.curTeam || !set || !this.rosterSpeciesID(set.species)) return;
		this.cancelSetProfile();
		this.profileAddition = {team: this.curTeam, set: set, species: set.species, index: index, remove: !!remove};
		var data = this.rosterData();
		var html = '<section class="profile-add-panel" aria-label="Add Pokémon to profile"><h3>Add ' + escape(Dex.species.get(set.species).name) + ' to profile</h3>' +
			'<p>Profiles are Pokémon lists saved in this browser. Includes matching Mega and Gmax forms. Your build stays in this team.</p>' +
			'<label>Profile <select class="profile-add-target">' + data.profiles.map(function (profile) {
			return '<option value="' + escape(profile.id) + '"' + (profile.id === data.selected ? ' selected' : '') + '>' + escape(profile.name) + '</option>';
		}).join('') + '<option value="">Create a new profile…</option></select></label>' +
			'<label class="profile-add-name-label">New profile name <input class="textbox profile-add-name" maxlength="80" /></label>' +
			'<p><button class="button" name="confirmSetProfile">Add to profile</button> ' + button('cancelSetProfile', 'Cancel') + '</p><p class="profile-add-status" role="status" aria-live="polite"></p></section>';
		if (remove) {
			html = '<section class="profile-add-panel" aria-label="Remove Pokémon from list"><h3>Remove ' + escape(set.species) + ' from list</h3><p>Includes its matching Mega and battle forms. Your team stays unchanged.</p><label>List <select class="profile-add-target">' + data.profiles.map(function (profile) {
				return '<option value="' + escape(profile.id) + '"' + (profile.id === data.selected ? ' selected' : '') + '>' + escape(profile.name) + '</option>';
			}).join('') + '</select></label><p>' + button('confirmSetProfile', 'Remove from list') + button('cancelSetProfile', 'Cancel') + '</p><p class="profile-add-status" role="status" aria-live="polite"></p></section>';
		}
		this.$('.set-profile-actions[data-index="' + index + '"]').append(html);
		this.profileTargetChange();
		this.$('.profile-add-target').focus();
	};
	proto.profileTargetChange = function () {
		this.$('.profile-add-name-label').prop('hidden', !!this.$('.profile-add-target').val());
		this.$('.profile-add-status').text('');
	};
	proto.cancelSetProfile = function () {
		var draft = this.profileAddition;
		this.profileAddition = null;
		this.$('.profile-add-panel').remove();
		if (draft) this.$('[name=addSetToProfile][value="' + draft.index + '"]').focus();
	};
	proto.confirmSetProfile = function () {
		if (Storage.prefs.queue && Storage.prefs.queue.length) return this.$('.profile-add-status').text('Please wait for the current save, then try again.');
		var draft = this.profileAddition;
		if (!draft) return;
		if (this.curTeam !== draft.team || this.curSetList[draft.index] !== draft.set || draft.species !== draft.set.species) return this.cancelSetProfile();
		var data = T.clone(this.rosterData()), target = this.$('.profile-add-target').val();
		var profile = data.profiles.find(function (entry) { return entry.id === target; });
		var status = this.$('.profile-add-status');
		if (target && !profile) return status.text('This profile was removed. Cancel and choose another profile.');
		if (draft.remove && !profile) return status.text('Choose an existing list first.');
		if (!target) {
			var name = String(this.$('.profile-add-name').val() || '').trim().slice(0, 80);
			if (!name) { status.text('Enter a name for the new profile.'); this.$('.profile-add-name').focus(); return; }
			if (data.profiles.some(function (entry) { return entry.name.toLowerCase() === name.toLowerCase(); })) return status.text('That profile name already exists. Choose it from the list or use a different name.');
			profile = {id: T.uid(), name: name, species: []};
			data.profiles.push(profile);
		}
		var ids = draft.remove ? this.rosterBranchSpecies(this.rosterSpeciesID(draft.species)) : this.rosterExpandedSpecies(this.rosterSpeciesID(draft.species));
		var selectedChanged = data.selected !== profile.id;
		data.selected = profile.id;
		var removedEntries = profile.species.map(function (id, index) { return {id: id, index: index}; }).filter(function (entry) { return ids.indexOf(entry.id) >= 0; });
		var added = ids.filter(function (id) { return profile.species.indexOf(id) < 0; });
		if (draft.remove) {
			added = profile.species.filter(function (id) { return ids.indexOf(id) >= 0; });
			profile.species = profile.species.filter(function (id) { return ids.indexOf(id) < 0; });
		} else profile.species = profile.species.concat(added);
		if (added.length || selectedChanged) {
			try {
				// Commit the existing local preference cache before publishing in memory.
				// prefs.save otherwise swallows browser quota/permission failures.
				var prefs = Object.assign({}, Storage.prefs.data, {rosterprofiles: data});
				window.localStorage.setItem('showdown_prefs', JSON.stringify(prefs));
				this.saveRosterProfiles(data);
			} catch (error) { status.text('Could not save in this browser. Free up storage or allow site storage, then try again.'); return; }
		}
		var index = draft.index;
		if (draft.remove && added.length) this.rosterRemovalUndo = {profile: profile.id, entries: removedEntries};
		this.cancelSetProfile();
		this.$('.set-profile-status[data-index="' + index + '"]').text(draft.remove ? (added.length ? 'Removed ' + added.length + ' entries from ' + profile.name + '. Team unchanged.' : 'This branch is not in ' + profile.name + '.') : added.length ? 'Added to ' + profile.name + '. Team unchanged.' : 'Already in ' + profile.name + '. No duplicate added.');
		if (draft.remove && added.length) this.$('.set-profile-status[data-index="' + index + '"]').append(' <button class="button small" name="undoRosterSpeciesRemoval">Undo</button>');
	};
	proto.events['change .profile-add-target'] = 'profileTargetChange';
	var profileRenderSet = proto.renderSet;
	proto.renderSet = function (set, index) {
		var html = profileRenderSet.apply(this, arguments);
		if (!set.species) return html;
		var previewControls = html.match(/<!-- COMPACT FORM CONTROL -->([\s\S]*?)<!-- END COMPACT FORM CONTROL -->/);
		html = html.replace(/<!-- COMPACT FORM CONTROL -->[\s\S]*?<!-- END COMPACT FORM CONTROL -->/, '');
		var controls = '<div class="set-profile-actions" data-index="' + index + '"><div class="set-tools-row"><span class="set-tools-label">Roster list</span><div class="set-tools-controls">' + button('addSetToProfile', 'Add to list', index) + button('removeSetFromProfile', 'Remove from roster…', index) + '</div></div><span class="set-profile-status" data-index="' + index + '" role="status" aria-live="polite"></span></div>';

		var form = '<div class="ev-form-tools">' + (previewControls && previewControls[1] ? previewControls[1] + button('closeFormPreview', 'Reset preview') : button('toggleFormPreview', 'Preview battle form', index)) + '</div>';
		return html.replace('<!-- SET PROFILE ACTIONS -->', controls + form);
	};
	var profileBack = proto.back;
	proto.back = function () { this.cancelSetProfile(); return profileBack.apply(this, arguments); };
	var validationSetView = proto.updateSetView;
	proto.updateSetView = function () {
		var result = validationSetView.apply(this, arguments);
		this.$('.teamwrapper > .pad').first().append(' <button class="button validation-primary" name="validate">Validate team</button>');
		return result;
	};


})(window, jQuery);
// END LOCAL TEAMBUILDER TOOLS

// Species passives are informational; they are not saved in the team's ability slot.
function renderStarterPassives(species) {
	if (!species || !species.passives || !species.passives.length) return '';
	return '<div class="starter-passives"><label>Passive</label>' + species.passives.map(function (id) {
		var ability = Dex.getPassiveAbilityDetails(id);
		return '<button type="button" class="passive-chip" data-passive-id="' + BattleLog.escapeHTML(id) + '" aria-expanded="false" title="Passive: ' + BattleLog.escapeHTML(ability.name) + ' (click for details)" data-description="' + BattleLog.escapeHTML(ability.shortDesc) + '" data-full-description="' + BattleLog.escapeHTML(ability.desc || ability.shortDesc) + '">' + BattleLog.escapeHTML(ability.name) + '</button>';
	}).join(' ') + '</div>';
}

// Keep a searchable picker beside the results, including on touch screens.
(function () {
	if (!window.TeambuilderRoom || !window.TeambuilderRoom.prototype) return;
	var proto = window.TeambuilderRoom.prototype;
	var updateSetView = proto.updateSetView;
	proto.updateSetView = function () {
		var result = updateSetView.apply(this, arguments);
		var bar = this.$('.picker-return-bar');
		bar.prepend('<label class="picker-search"><span class="picker-search-label">Search Pokémon</span><input class="textbox picker-search-input" type="search" placeholder="Search Pokémon" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" /></label>');
		var options = $('<div class="picker-options-bar"></div>');
		bar.after(options);
		options.append(this.$('.teambuilder-results > .roster-profiles, .teambuilder-results > .pokemon-picker-filters'));
		this.pickerSearchActive = false;
		return result;
	};
	var updateChart = proto.updateChart;
	proto.updateChart = function () {
		var result = updateChart.apply(this, arguments);
		var searchable = this.curChartType in this.searchChartTypes;
		var label = {pokemon: 'Pokémon', item: 'items', ability: 'abilities', move: 'moves'}[this.curChartType];
		this.$('.picker-search').prop('hidden', !searchable);
		this.$('.picker-options-bar').prop('hidden', false);
		if (searchable) {
			var input = this.$('.picker-search-input');
			this.$('.picker-search-label').text('Search ' + label);
			input.attr({'placeholder': 'Search ' + label, 'aria-label': 'Search ' + label}).val(this.$('input[name=' + this.curChartName + ']').val());
			if (this.pickerSearchActive) this.search.$inputEl = input;
		}
		return result;
	};
	proto.pickerSearchFocus = function () {
		this.pickerSearchActive = true;
		if (this.search) this.search.$inputEl = this.$('.picker-search-input');
	};
	proto.pickerSearchInput = function (event) {
		if (!(this.curChartType in this.searchChartTypes)) return;
		this.$('input[name=' + this.curChartName + ']').val(event.currentTarget.value);
		this.updateChart();
	};
	proto.pickerSearchKeydown = function (event) {
		if (!(this.curChartType in this.searchChartTypes)) return;
		if (event.keyCode !== 13) {
			if ([38, 40, 27, 8].includes(event.keyCode)) this.chartKeydown(event);
			return;
		}
		event.preventDefault();
		event.stopPropagation();
		var first = this.$chart.find('a.hover[data-entry]').first();
		if (!first.length) first = this.$chart.find('a[data-entry]').first();
		if (first.length) this.chartClick({currentTarget: first[0], target: first[0], keyboard: true});
	};
	var chartFocus = proto.chartFocus;
	proto.chartFocus = function () {
		this.pickerSearchActive = false;
		return chartFocus.apply(this, arguments);
	};
	proto.moveResultPointerDown = function (event) {
		if (this.curChartType === 'move' && !$(event.target).closest('.pokemon-passive-badge').length) {
			// Keep result clicks from blurring/committing the input before chartClick runs.
			event.preventDefault();
		}
	};
	proto.events['pointerdown .utilichart a'] = 'moveResultPointerDown';
	var chartClick = proto.chartClick;
	proto.chartClick = function (event) {
		if (this.pickerSearchActive && this.search.addFilter(event.currentTarget)) {
			if (this.search.q) this.$('input[name=' + this.curChartName + ']').val('');
			this.$('.picker-search-input').val('')[0].focus({preventScroll: true});
			this.search.find('');
			return;
		}
		var pointerMove = this.curChartType === 'move' && !event.keyboard &&
   !(event.originalEvent && event.originalEvent.detail === 0);
		if (event.preventDefault) event.preventDefault();
		if (!pointerMove) return chartClick.apply(this, arguments);
		this.pointerMoveSelection = true;
		try { return chartClick.apply(this, arguments); } finally {
			this.pointerMoveSelection = false;
		}
	};
	// Replacing an editor must not let native focus drag the room to its moves.
	proto.focusChartInput = function (name, select) {
		var input = this.$('input[name=' + name + ']')[0];
		if (!input) return;
		input.focus({preventScroll: true});
		if (select) input.select();
	};
	proto.returnToPokemonEditor = function (automatic) {
		var input = this.curChartName && this.$('input[name=' + this.curChartName + ']')[0];
		var editor = this.$('.teamchartbox.individual')[0] || input;
		if (!editor) return;
		if (editor !== input && this.mobileReturning && window.matchMedia && window.matchMedia('(max-width:639px)').matches) {
			// Returning to the card dismisses the keyboard and lets the same field receive focus on the next tap.
			editor.tabIndex = -1;
			editor.focus({preventScroll: true});
		} else if (input) {
			input.focus({preventScroll: true});
		}
		// A selection is not a request to scroll a partially visible editor to the top.
		var bounds = editor.getBoundingClientRect();
		var viewport = this.el.getBoundingClientRect();
		if (automatic === true && bounds.bottom > viewport.top && bounds.top < viewport.bottom) return;
		// An explicit Back action reveals an off-screen field using the smallest scroll.
		if (bounds.top < viewport.top || bounds.bottom > viewport.bottom) {
			editor.scrollIntoView({block: 'start', behavior: 'auto'});
		}
	};
	proto.events['focus .picker-search-input'] = 'pickerSearchFocus';
	proto.events['input .picker-search-input'] = 'pickerSearchInput';
	proto.events['keydown .picker-search-input'] = 'pickerSearchKeydown';
})();

(function () {
	var p = window.TeambuilderRoom.prototype, render = p.renderSet;
	p.togglePassiveDetails = function (event) {
		event.preventDefault();
		var chip = $(event.currentTarget), card = chip.closest('.setchart');
		if (!card.length) card = chip.closest('.form-preview-tools');
		if (!card.length) return;
		var open = chip.attr('aria-expanded') === 'true';
		card.find('.set-passive-description').remove();
		card.find('.passive-chip').attr('aria-expanded', 'false').removeAttr('aria-controls');
		if (open) return;
		this.passiveHelpId = (this.passiveHelpId || 0) + 1;
		var id = 'teambuilder-passive-help-' + this.passiveHelpId;
		chip.attr({'aria-expanded': 'true', 'aria-controls': id});
		$('<div class="set-passive-description passive-description" role="note"></div>')
			.attr('id', id).text(chip.attr('data-description')).appendTo(card);
		var opening = chip.attr('data-opening-type-profile');
		if (opening) $('<p class="passive-context-description"></p>').text(opening).appendTo(card.find('#' + id));
		var full = chip.attr('data-full-description');
		if (full && full !== chip.attr('data-description')) {
			var details = $('<details><summary>Full details</summary><ul></ul></details>');
			Dex.getAbilityDescriptionLines(full).forEach(function (line) {
				$('<li></li>').text(line).appendTo(details.find('ul'));
			});
			details.appendTo(card.find('#' + id));
		}
	};
	p.events['click .passive-chip'] = 'togglePassiveDetails';
	p.renderSet = function (set, index) {
		var html = render.apply(this, arguments), preview = this.currentFormPreview(set);
		var display = preview ? Object.assign({}, set, {species: preview.name, ability: preview.ability}) : set;
		var species = Dex.getAbilityFormPreview(display, this.curTeam.dex).species;
		html = html.replace('<div class="setcol setcol-icon">', '<div class="setcol setcol-icon"><div class="mobile-form-sprite" role="img" aria-label="' + BattleLog.escapeHTML(species.name) + '" style="' + Dex.getTeambuilderSprite(display, this.curTeam.gen) + '"></div>');
		var openingType = Dex.getOpeningTypeProfile(display, this.curTeam.dex);
		if (openingType) {
			var passiveId = openingType.indexOf('Adaptive Cell') >= 0 ? 'adaptivecell' : 'eclipsevision';
			var attached = false, detail = BattleLog.escapeHTML(openingType);
			html = html.replace(/<button\b[^>]*class="passive-chip"[^>]*>/g, function (tag) {
				if (tag.indexOf('data-passive-id="' + passiveId + '"') < 0) return tag;
				attached = true;
				return tag.replace(' title="', ' data-opening-type-profile="' + detail + '" title="' + detail + ' ');
			});
			if (!attached) html = html.replace(/<input\b[^>]*name="ability"[^>]*>/, function (tag) {
				return tag.replace(/\s*\/?>$/, ' title="' + detail + '" aria-description="' + detail + '" />');
			});
		}
		return html;
	};
	var updateStats = p.updateStatForm;
	p.updateStatForm = function () {
		var result = updateStats.apply(this, arguments);
		this.$el.addClass('compact-ev-workflow');
		this.$('.ev-form-tools').remove();
		$(this.renderSet(this.curSet, this.curSetLoc)).find('.ev-form-tools').insertBefore(this.$('.statform').first());
		return result;
	};
	var updateChart = p.updateChart;
	p.updateChart = function () { this.$el.toggleClass('compact-ev-workflow', this.curChartType === 'stats'); return updateChart.apply(this, arguments); };
	// These actions replace the card. Preserve the room position and restore the EV editor.
	['toggleFormPreview', 'closeFormPreview', 'formPreviewChange'].forEach(function (name) {
		var original = p[name];
		p[name] = function () {
			if (!this.el) return original.apply(this, arguments);
			var top = this.el.scrollTop, left = this.el.scrollLeft, stats = this.curChartType === 'stats';
			var result = original.apply(this, arguments);
			if (stats) { this.curChartType = 'stats'; this.updateStatForm(); }
			this.el.scrollTop = top; this.el.scrollLeft = left;
			return result;
		};
	});
	var setView = p.updateSetView;
	p.updateSetView = function () {
		// A removed editor must not retain a profile transaction for a previous card.
		this.profileAddition = null;
		var result = setView.apply(this, arguments);
		this.$el.toggleClass('compact-ev-workflow', this.curChartType === 'stats');
		return result;
	};
})();

(function () {
	var p = window.TeambuilderRoom.prototype, render = p.renderSet; p.renderSet = function (set, index) {
		var html = render.apply(this, arguments), species = toID(set.species); if (species !== 'meloettaencore' && species !== 'meloettapirouette')
			return html; (set.moves || []).forEach(function (name, i) {
			if (toID(name) !== 'relicsong')
				return; var label = species === 'meloettaencore' ? 'Encore Aria · Fairy' : 'Pirouette Dance · Fighting'; var pattern = new RegExp('(<input[^>]*name="move' + (i + 1) + '"[^>]*>)'); html = html.replace(pattern, '$1<small class="meloetta-move-preview" style="display:block;font-size:10px;white-space:nowrap" title="The same Relic Song PP slot uses this form-specific move. Encore Aria selects the stronger physical dance or special sound separately for each foe; Pirouette Dance is special.">' + label + '</small>');
		}); return html;
	};
})();


// Memory combinations follow the current set; never cache them on a species or ability.
(function () {
	var p = window.TeambuilderRoom.prototype, render = p.renderSet;
	p.renderRKSMemory = function (set) {
		var dex = this.curTeam.dex, species = dex.species.get(set.species);
		if (toID(set.ability) === 'unstableevo') {
			var forms = Dex.getUnstableEvoForms();
			return '<details class="unstable-evo-guide"><summary>Unstable Evo forms</summary><small>All forms keep Filter and Self Sufficient.</small><table><thead><tr><th>Move</th><th>Form</th><th>Ability effects</th></tr></thead><tbody>' +
				Object.entries(forms).map(function (entry) {
					var route = entry[1];
					return '<tr>' + [dex.moves.get(route.move).name, dex.species.get(entry[0]).name,
						route.components.map(function (id) { return dex.abilities.get(id).name; }).join(' + ')
					].map(function (label) { return '<td>' + BattleLog.escapeHTML(label) + '</td>'; }).join('') + '</tr>';
				}).join('') + '</tbody></table></details>';
		}
		if (species.baseSpecies !== 'Silvally' || toID(set.ability) !== 'rkssystem') return '';
		var parts = Dex.getAbilityDisplayComponents('rkssystem', dex, species.passives, species.id, set.item || '');
		return '<small class="rks-memory-components" style="display:block;white-space:normal;width:230px;margin-left:-122px;padding-top:3px">Heals 1/16 HP each turn. ' + (Dex.getRKSMemoryPassive(species.id, set.ability, set.item) ? 'Memory passive: ' : 'Ability effect: ') + parts.map(function (id) { return BattleLog.escapeHTML(dex.abilities.get(id).name); }).join(' + ') + '</small>';
	};
	p.renderSet = function (set) {
		var html = render.apply(this, arguments), guide = this.renderRKSMemory(set);
		return toID(set.ability) === 'unstableevo' ? html.replace(/<\/li>\s*$/, guide + '</li>') :
			html.replace(/(<input[^>]*name="ability"[^>]*>)/, '$1' + guide);
	};
	var chartSet = p.chartSet;
	p.chartSet = function () {
		var result = chartSet.apply(this, arguments);
		if (this.curSet) {
			this.$('.rks-memory-components, .unstable-evo-guide').remove();
			var guide = this.renderRKSMemory(this.curSet);
			if (toID(this.curSet.ability) === 'unstableevo') this.$('.setchart').first().after(guide);
			else this.$('input[name=ability]').after(guide);
		}
		return result;
	};
})();

// Generated eligibility IDs from server data/aevian-king-moves.ts.
(function () {
	var ids = ["dragoncheer", "purify", "healbell", "dragonbreath", "lifedew", "megahorn", "dragonpulse", "instruct", "fakeout", "recover", "aurasphere", "calmmind", "defog", "dracometeor", "dragonclaw", "naturepower", "outrage", "slackoff", "thunderwave"], proto = window.TeambuilderRoom.prototype;
	function showEventMoveWarning() {
		if (!this.curSet || !['politoed', 'politoedrejuv'].includes(toID(this.curSet.species))) return;
		this.$('.aevian-move-warning').remove();
		this.$('input[data-aevian-invalid]').removeAttr('aria-invalid data-aevian-invalid');
		var set = this.curSet; if (!set || !['politoed', 'politoedrejuv'].includes(toID(set.species)) || toID(set.ability) === 'aevianking') return;
		var invalid = (set.moves || []).filter(function (m) {return ids.includes(toID(m));});
		if (!invalid.length) return;
		(set.moves || []).forEach(function (m, i) {if (ids.includes(toID(m))) this.$('input[name=move' + (i + 1) + ']').attr({'aria-invalid':'true', 'data-aevian-invalid':'true'});}, this);
		this.$('.setchart').first().after('<p class="aevian-move-warning" role="status">Requires Aevian King: ' + invalid.map(BattleLog.escapeHTML).join(', ') + '. These moves remain selected; change the ability or replace them.</p>');
	}
	['updateSetTop', 'updateChart', 'chartSet', 'chartChange'].forEach(function (name) {var original = proto[name]; if (!original) return; proto[name] = function () {var result = original.apply(this, arguments); showEventMoveWarning.call(this); return result;};});
})();

// Generated eligibility IDs from server data/aevian-ascendance-moves.ts.
(function () {
	var ids = ["scentedgeyser", "purify", "aurasphere", "healbell", "dragonbreath", "hypervoice", "dragonpulse", "recover", "calmmind", "defog", "dracometeor", "dragoncheer", "outrage"], proto = window.TeambuilderRoom.prototype;
	function showEventMoveWarning() {
		if (!this.curSet || !['poliwrath', 'poliwrathrejuv'].includes(toID(this.curSet.species))) return;
		this.$('.aevian-move-warning').remove();
		this.$('input[data-aevian-invalid]').removeAttr('aria-invalid data-aevian-invalid');
		var set = this.curSet; if (!set || !['poliwrath', 'poliwrathrejuv'].includes(toID(set.species)) || toID(set.ability) === 'aevianascendance') return;
		var invalid = (set.moves || []).filter(function (m) {return ids.includes(toID(m));});
		if (!invalid.length) return;
		(set.moves || []).forEach(function (m, i) {if (ids.includes(toID(m))) this.$('input[name=move' + (i + 1) + ']').attr({'aria-invalid':'true', 'data-aevian-invalid':'true'});}, this);
		this.$('.setchart').first().after('<p class="aevian-move-warning" role="status">Requires Aevian Ascendance: ' + invalid.map(BattleLog.escapeHTML).join(', ') + '. These moves remain selected; change the ability or replace them.</p>');
	}
	['updateSetTop', 'updateChart', 'chartSet', 'chartChange'].forEach(function (name) {var original = proto[name]; if (!original) return; proto[name] = function () {var result = original.apply(this, arguments); showEventMoveWarning.call(this); return result;};});
})();

// Generated eligibility IDs from server data/aevian-web-moves.ts.
(function () {
	var ids = ["splinteredweb", "uturn", "glare", "rocksmash", "rockthrow", "rockpolish", "rockblast", "rocktomb", "partingshot", "fling", "stealthrock", "crosschop", "acrobatics", "stoneedge", "knockoff", "finalgambit", "arenitewall", "assurance", "beatup", "brickbreak", "brutalswing", "dig", "irondefense", "lashout", "poisonsweep", "revenge", "rockslide", "slashandburn", "snatch", "spikes", "stackingshot", "stompingtantrum", "strength", "superpower", "trailblaze"], proto = window.TeambuilderRoom.prototype;
	function showEventMoveWarning() {
		if (!this.curSet || !['galvantula', 'galvantularejuv'].includes(toID(this.curSet.species))) return;
		this.$('.aevian-move-warning').remove();
		this.$('input[data-aevian-invalid]').removeAttr('aria-invalid data-aevian-invalid');
		var set = this.curSet; if (!set || !['galvantula', 'galvantularejuv'].includes(toID(set.species)) || toID(set.ability) === 'aevianweb') return;
		var invalid = (set.moves || []).filter(function (m) {return ids.includes(toID(m));});
		if (!invalid.length) return;
		(set.moves || []).forEach(function (m, i) {if (ids.includes(toID(m))) this.$('input[name=move' + (i + 1) + ']').attr({'aria-invalid':'true', 'data-aevian-invalid':'true'});}, this);
		this.$('.setchart').first().after('<p class="aevian-move-warning" role="status">Requires Aevian Web: ' + invalid.map(BattleLog.escapeHTML).join(', ') + '. These moves remain selected; change the ability or replace them.</p>');
	}
	['updateSetTop', 'updateChart', 'chartSet', 'chartChange'].forEach(function (name) {var original = proto[name]; if (!original) return; proto[name] = function () {var result = original.apply(this, arguments); showEventMoveWarning.call(this); return result;};});
})();

// Unified Profiles keeps live membership in rosterprofiles and names in pokemontools.
(function ($) {
	if (!window.TeambuilderRoom || !window.TeambuilderTools || typeof BattleLog === 'undefined') return;
	var p = window.TeambuilderRoom.prototype, T = window.TeambuilderTools;
	function esc(value) {return BattleLog.escapeHTML(value);}
	T.libraryTabs = function (active) {
		return '<nav class="library-tabs" aria-label="Library sections">' + [['names', 'Profiles'], ['sets', 'Saved sets']].map(function (t) {return '<button type="button" class="button" name="libraryTab" value="' + t[0] + '" aria-pressed="' + ((active === 'lists' ? 'names' : active) === t[0]) + '">' + t[1] + '</button>';}).join('') + '</nav>';
	};
	T.profileGroup = function (profile, groups) {return profile && groups.find(function (g) {return g.id === profile.rosterProfile;}) || null;};
	T.unifiedProfileOptions = function (names, groups, selected) {
		var linked = new Set(names.map(function (n) {return n.rosterProfile;}));
		return '<option value="">Choose a profile</option>' + names.map(function (n) {var group = T.profileGroup(n, groups); return '<option value="' + esc(n.id) + '"' + (n.id === selected ? ' selected' : '') + '>' + esc(n.name) + (group ? '' : ' (names only)') + '</option>';}).join('') + groups.filter(function (g) {return !linked.has(g.id);}).map(function (g) {return '<option value="group:' + esc(g.id) + '">' + esc(g.name) + ' (group)</option>';}).join('');
	};
	var show = p.showToolsManager, refresh = p.refreshNicknameGroup, filter = p.filterNicknameRows;
	p.showToolsManager = function () {
		show.apply(this, arguments);
		if (this.librarySection === 'sets') return;
		this.$el.addClass('unified-profiles'); this.$('.local-tools-manager').addClass('roster-page');
		var data = this.toolsData(), groups = this.rosterData(), profile = data.nicknames.find(function (n) {return n.id === data.selectedNickname;}), group = T.profileGroup(profile, groups.profiles);
		this.$('.library-names > header h3').text('Profiles'); this.$('.library-names > header p').text('Choose Pokémon and give them names.');
		this.$('.nickname-profile-choice').html(T.unifiedProfileOptions(data.nicknames, groups.profiles, data.selectedNickname)).attr('aria-label', 'Profile');
		this.$('.nickname-profile-choice').parent().contents().filter(function () {return this.nodeType === 3;}).first().replaceWith('Profile');
		this.$('[name=newNicknameProfile]').attr('name', 'newUnifiedProfile').text('New profile');
		this.$('.nickname-group-choice').val(group ? group.id : '');
		var manager = this.$('.library-names > .library-step').first().find('details.library-secondary').first();
		if (profile) {
			if (!manager.length) manager = $('<details class="library-secondary"><summary>Manage profile</summary></details>').appendTo(this.$('.library-names > .library-step').first());
			var linkage = this.$('.nickname-group-choice').closest('label');
			if (linkage.length) {linkage.find('select').attr('aria-label', 'Membership group'); linkage.contents().filter(function () {return this.nodeType === 3;}).first().replaceWith('Membership group '); manager.append(linkage);}
			manager.append('<p class="tools-note">Link an existing group without merging saved names.</p>');
			if (group) manager.append('<div class="library-actions"><button class="button" name="renameRosterProfile">Rename group</button><button class="button" name="deleteRosterProfile">Delete group</button></div>');
			this.$('.library-row-tools').prepend('<label>Find Pokémon<input type="search" class="textbox roster-species-search" placeholder="Add a member" aria-label="Find a profile member" /></label><div class="roster-species-matches" aria-live="polite"></div>');
			this.$('.nickname-search').attr('placeholder', 'Find a member or name');
			this.$('.library-row-tools').append('<label><input type="checkbox" class="profile-other-names" /> Other saved names</label>');
			this.$('.nickname-rows').before('<p class="profile-membership-note tools-note"></p><label class="library-check"><input type="checkbox" class="roster-profile-filter"' + (groups.enabled && group && groups.selected === group.id ? ' checked' : '') + ' /> Use this group in the Pokémon picker</label>');
			this.$('.nickname-rows').before('<label class="library-check"><input type="checkbox" class="nickname-add-members" checked /> Add Pokémon when saving new or edited nicknames</label><p class="tools-note">Includes matching Megas and Gmax forms. An empty group is filled from your entered names; other saved names stay outside an existing group unless edited.</p>');
			this.$('.library-save-actions').after('<p class="roster-edit-status" role="status"></p>');
			var imports = '<details class="library-secondary roster-import-section"><summary>Import Pokémon members</summary><input class="textbox roster-import-name" placeholder="New profile name" aria-label="Imported group name" maxlength="80" /><textarea class="textbox roster-import-text" rows="4" aria-label="Pokémon list" placeholder="One Pokémon per line"></textarea><div class="library-actions"><button class="button" name="previewRosterImport" value="new">Preview new group</button><button class="button" name="previewRosterImport" value="add">Preview additions</button><button class="button" name="previewRosterImport" value="replace">Preview replacement</button></div><div class="roster-import-preview" aria-live="polite"></div></details>';
			manager.append(imports);
		}
		this.$('.library-backup > p.tools-note').first().text('Includes saved sets, profiles and groups. Teams and unsaved drafts are not included.');
		if (profile) {
			var options = $('<details class="library-secondary profile-view-options"><summary>View options</summary></details>');
			options.append(this.$('.nickname-team-only').closest('label')).append(this.$('.profile-other-names').closest('label'));
			this.$('.library-row-tools').after(options);
			this.$('.nickname-search').hide();
			this.$('[name=addTeamNicknameRows]').attr('name', 'addTeamProfileMembers').text('Add team').prop('disabled', !this.curTeam).attr('title', this.curTeam ? '' : 'Open a team first');
		}
		this.refreshNicknameGroup();
	};
	p.nicknameGroupProfile = function () {
		var data = this.toolsData(true), profile = data.nicknames.find(function (n) {return n.id === data.selectedNickname;});
		return T.profileGroup(profile, this.rosterData().profiles);
	};
	p.refreshNicknameGroup = function () {
		refresh.apply(this, arguments);
		if (!this.$el.hasClass('unified-profiles')) return;
		var group = this.nicknameGroupProfile(), self = this;
		this.$('.profile-member-remove').remove();
		this.$('.nickname-row[data-group-entry]').each(function () {var row = $(this), id = T.id(row.find('.nickname-species').val()); row.append('<button class="button profile-member-remove" name="removeProfileMember" value="' + esc(id) + '" aria-label="Remove ' + esc(Dex.species.get(id).name) + ' from group">Remove member</button>');});
		this.$('.profile-membership-note').text(group ? group.species.length + ' members · Removing a member keeps its saved names.' : 'Names only. Add a Pokémon to start a linked group.');
		this.$('.nickname-empty-hint').toggle(!group || !group.species.length);
		this.$('.roster-species-search').val(this.profileMemberSearch || '');
		if (group) {var data = this.rosterData(); data.selected = group.id; Storage.prefs('rosterprofiles', data); this.searchRosterSpecies();}
		this.$('[name=previewRosterImport][value=add], [name=previewRosterImport][value=replace]').prop('disabled', !group).attr('title', group ? '' : 'Add a member first');
		this.filterNicknameRows();
	};
	p.nicknameSettingsChange = function () {
		this.saveNicknameDraft(); this.captureLibraryView(); this.rosterImportPreview = null;
		var data = this.toolsData(), selected = this.$('.nickname-profile-choice').val() || '';
		if (selected.indexOf('group:') === 0) {
			var group = this.rosterData().profiles.find(function (g) {return g.id === selected.slice(6);}); if (!group) return;
			var existing = data.nicknames.find(function (n) {return n.rosterProfile === group.id;});
			if (!existing) {existing = {id:T.uid(), name:group.name, entries:{}, genderEntries:{}, rosterProfile:group.id}; data.nicknames.push(existing);}
			selected = existing.id;
		}
		this.profileMemberSearch = ''; data.selectedNickname = selected; data.autoNickname = !!this.$('.auto-nickname').prop('checked'); this.saveToolsData(data);
		if (this.libraryViews && this.libraryViews.names) {this.libraryViews.names.names = ''; this.libraryViews.names.teamOnly = false;}
		this.showToolsManager(); this.$('.nickname-profile-choice').focus();
	};
	p.nicknameGroupChange = function () {
		this.saveNicknameDraft(); var data = this.toolsData(), profile = data.nicknames.find(function (n) {return n.id === data.selectedNickname;}); if (!profile) return;
		var id = this.$('.nickname-group-choice').val() || ''; if (id && !this.rosterData().profiles.some(function (g) {return g.id === id;})) return;
		profile.rosterProfile = id; this.saveToolsData(data); this.showToolsManager();
	};
	p.filterNicknameRows = function () {
		filter.apply(this, arguments);
		if (!this.$el || !this.$('.roster-filters').length) return;
		var mode = this.$('.nickname-team-only').prop('checked') ? 'team' : this.$('.nickname-unnamed').prop('checked') ? 'unnamed' : 'all';
		this.$('[name=rosterFilter]').each(function () {this.setAttribute('aria-pressed', String(this.value === mode));});
		var matches = this.$('.nickname-row:not(.nickname-head)').filter(function () {return this.style.display !== 'none';});
		this.$('.roster-no-results').prop('hidden', !!matches.length);
	};
	T.namesFromTeam = function (sets) {
		var members = new Set(), bySpecies = Object.create(null), rows = [];
		for (var set of sets) {
			if (!set.species) continue;
			var species = Dex.species.get(set.species), name = (set.name || '').trim();
			if (!species.exists || Dex.isSpeciesHidden(species.id)) throw new Error('Check the team slot for ' + set.species + ' before creating its profile.');
			members.add(species.id);
			if (!name || name === species.name) continue;
			if (!bySpecies[species.id]) bySpecies[species.id] = [];
			bySpecies[species.id].push([species.name, name, set.gender || species.gender || '']);
		}
		for (var names of Object.values(bySpecies)) {
			if (new Set(names.map(function (row) {return row[1];})).size === 1) rows.push(names[0].slice(0, 2));
			else rows.push.apply(rows, names);
		}
		var mapped = T.nicknameMappings(rows);
		return {species:Array.from(members), entries:mapped.entries, genderEntries:mapped.genderEntries};
	};
	p.createNameProfile = function (name, initial) {
		this.saveNicknameDraft();
		var groups = T.clone(this.rosterData()), data = this.toolsData();
		var group = {id:T.uid(), name:name, species:initial.species};
		groups.profiles.push(group); groups.selected = group.id;
		var profile = {id:T.uid(), name:name, entries:initial.entries, genderEntries:initial.genderEntries,
			gendered:!!Object.keys(initial.genderEntries).length, rosterProfile:group.id};
		data.nicknames.push(profile); data.selectedNickname = profile.id;
		this.profileMemberSearch = '';
		if (this.libraryViews && this.libraryViews.names) {this.libraryViews.names.names = ''; this.libraryViews.names.teamOnly = false;}
		this.saveToolsData(data, null, null, groups);
		this.showToolsManager();
		this.$(initial.species.length ? '.nickname-value:visible' : '.nickname-species:visible').first().focus();
	};
	p.createTeamNameProfile = function () {
		if (!this.curTeam) return;
		var initial;
		try {initial = T.namesFromTeam(this.curSetList || []);} catch (err) {return app.addPopupMessage(err.message);}
		if (!initial.species.length) return;
		var base = (this.curTeam.name || 'Team nicknames').trim().slice(0, 74) || 'Team nicknames';
		var taken = new Set(this.toolsData().nicknames.concat(this.rosterData().profiles).map(function (entry) {return entry.name.toLowerCase();}));
		var name = base;
		for (var i = 2; taken.has(name.toLowerCase()); i++) name = base + ' (' + i + ')';
		this.createNameProfile(name, initial);
	};
	p.newUnifiedProfile = function () {
		var self = this;
		app.addPopupPrompt('Profile name:', 'Create', function (name) {
			if (name && name.trim()) self.createNameProfile(name.trim().slice(0, 80), {species:[], entries:{}, genderEntries:{}});
		});
	};
	T.namedMemberAdditions = function (profile, mapped, group) {
		var ids = new Set(), empty = !group || !group.species.length;
		Object.keys(mapped.entries).forEach(function (id) {
			if (empty || mapped.entries[id] !== (profile.entries || {})[id]) ids.add(id);
		});
		Object.keys(mapped.genderEntries).forEach(function (id) {
			if (empty || Object.keys(mapped.genderEntries[id]).some(function (gender) {
				return mapped.genderEntries[id][gender] !== ((profile.genderEntries || {})[id] || {})[gender];
			})) ids.add(id);
		});
		return Array.from(ids);
	};
	p.addNamedProfileMembers = function (profile, mapped) {
		var groups = T.clone(this.rosterData()), group = T.profileGroup(profile, groups.profiles), self = this;
		var ids = T.namedMemberAdditions(profile, mapped, group);
		if (!ids.length) return;
		if (!group) {group = {id:T.uid(), name:profile.name, species:[]}; groups.profiles.push(group);}
		ids.forEach(function (id) {
			self.rosterExpandedSpecies(id).forEach(function (form) {if (!group.species.includes(form)) group.species.push(form);});
		});
		groups.selected = group.id;
		Storage.prefs('rosterprofiles', groups);
		profile.rosterProfile = group.id;
	};
	var edit = p.editRosterSpecies;
	p.editRosterSpecies = function (id, remove) {
		if (!this.$el.hasClass('unified-profiles') || !this.toolsView) return edit.apply(this, arguments);
		this.saveNicknameDraft(); var group = this.nicknameGroupProfile(), data = this.toolsData(), profile = data.nicknames.find(function (n) {return n.id === data.selectedNickname;}); if (!profile) return;
		var groups = this.rosterData(); if (!group) {group = {id:T.uid(), name:profile.name, species:[]}; groups.profiles.push(group); profile.rosterProfile = group.id; this.saveToolsData(data);}groups.selected = group.id; Storage.prefs('rosterprofiles', groups); this.profileMemberSearch = this.$('.roster-species-search').val() || '';
		var result = edit.apply(this, arguments); this.showToolsManager(); this.$('.roster-species-search').focus(); return result;
	};
	p.removeProfileMember = function (id) {return this.editRosterSpecies(id, true);};
	p.showRosterProfiles = function () {this.saveNicknameDraft(); this.profilesView = false; this.librarySection = 'names'; this.toolsView = true; this.showToolsManager();};
	p.openRosterManager = p.showRosterProfiles;
	p.libraryTab = function (section) {this.captureLibraryView(); this.saveNicknameDraft(); this.profilesView = false; this.librarySection = section === 'sets' ? 'sets' : 'names'; this.showToolsManager();};
	p.events['change .profile-other-names'] = 'filterNicknameRows';

	var saveRoster = p.saveRosterProfiles;
	p.saveRosterProfiles = function (data) {
		var result = saveRoster.apply(this, arguments);
		if (this.toolsView && this.$el.hasClass('unified-profiles')) {
			this.$('.nickname-profile-choice').html(T.unifiedProfileOptions(this.toolsData().nicknames, data.profiles, this.toolsData().selectedNickname));
			this.refreshNicknameGroup();
			if (data.deleted) this.$('.roster-edit-status').append('<button class="button" name="undoRosterDelete">Undo group deletion</button>');
		}
		return result;
	};
	var oldRefresh = p.refreshNicknameGroup;
	p.refreshNicknameGroup = function () {
		var result = oldRefresh.apply(this, arguments), group = this.nicknameGroupProfile();
		this.$('.roster-profile-filter').prop('disabled', !group).attr('title', group ? '' : 'Add a member or link a group first');
		if (group && this.rosterRemovalUndo && this.rosterRemovalUndo.profile === group.id) this.$('.roster-edit-status').html('Member removed. Saved names kept. <button class="button" name="undoRosterSpeciesRemoval">Undo</button>');
		return result;
	};
	T.unifiedBackup = function (names, groups) {var result = T.clone(names); result.profileGroups = T.clone(groups.profiles); return result;};
	var parseNames = T.parse;
	T.parse = function (text) {
		var result = parseNames(text), original = JSON.parse(text), ids = Object.create(null);
		if (original.profileGroups !== undefined && !Array.isArray(original.profileGroups)) throw new Error('Invalid profile groups.');
		result.profileGroups = (original.profileGroups || []).map(function (g) {
			if (!g || typeof g.id !== 'string' || Object.prototype.hasOwnProperty.call(ids, g.id) || typeof g.name !== 'string' || !g.name.trim() || !Array.isArray(g.species)) throw new Error('Invalid profile group.');
			var id = T.uid(); ids[g.id] = id; var members = [];
			g.species.forEach(function (raw) {var species = Dex.species.get(raw); if (!species.exists) throw new Error('Unknown group Pokémon.'); if (!members.includes(species.id))members.push(species.id);});
			return {id:id, name:g.name.trim().slice(0, 80), species:members};
		});
		result.nicknames.forEach(function (n, index) {var group = ids[original.nicknames[index].rosterProfile]; if (group)n.rosterProfile = group;});
		return result;
	};
	p.mergeImportedProfileGroups = function (incoming) {
		if (!(incoming.profileGroups || []).length) return;
		var data = this.rosterData(); data.profiles = data.profiles.concat(incoming.profileGroups); Storage.prefs('rosterprofiles', data);
	};
	var confirmImport = p.confirmLibraryImport;
	p.confirmLibraryImport = function () {if (this.pendingLibraryImport) this.mergeImportedProfileGroups(this.pendingLibraryImport); return confirmImport.apply(this, arguments);};
	p.downloadToolsBackup = function () {
		this.saveNicknameDraft(); var data = T.unifiedBackup(this.toolsData(), this.rosterData());
		var url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], {type:'application/json'})), link = document.createElement('a'); link.href = url; link.download = 'teambuilder-library.json'; link.click(); setTimeout(function () {URL.revokeObjectURL(url);}, 1000);
	};
	p.exportToolsLibrary = function () {if (!this.saveNicknameMappings(this.exportToolsLibrary.bind(this))) return; this.libraryTransferDirty = false; if (this.libraryInputDraft) delete this.libraryInputDraft.transfer; this.$('.tools-transfer').val(JSON.stringify(T.unifiedBackup(this.toolsData(), this.rosterData()), null, 2)).focus().select();};
	p.importToolsLibrary = function () {
		this.saveNicknameDraft(); try {var incoming = T.parse(this.$('.tools-transfer').val()), data = this.toolsData(); data.builds = data.builds.concat(incoming.builds); data.nicknames = data.nicknames.concat(incoming.nicknames); this.mergeImportedProfileGroups(incoming); this.saveToolsData(data); this.libraryTransferDirty = false; if (this.libraryInputDraft) delete this.libraryInputDraft.transfer; this.showToolsManager();} catch (err) {app.addPopupMessage(err.message);}
	};

	var searchMembers = p.searchRosterSpecies;
	p.searchRosterSpecies = function () {var result = searchMembers.apply(this, arguments); if (this.toolsView && this.$el.hasClass('unified-profiles')) {var query = this.$('.roster-species-search').val() || ''; this.$('.nickname-search').val(query); this.filterNicknameRows();} return result;};
	p.addTeamProfileMembers = function () {
		if (!this.curTeam || !this.curSetList) return; this.saveNicknameDraft(); var names = this.toolsData(), profile = names.nicknames.find(function (n) {return n.id === names.selectedNickname;}); if (!profile) return;
		var data = this.rosterData(), group = T.profileGroup(profile, data.profiles), self = this; if (!group) {group = {id:T.uid(), name:profile.name, species:[]}; data.profiles.push(group); profile.rosterProfile = group.id; this.saveToolsData(names);}
		this.curSetList.forEach(function (set) {var id = self.rosterSpeciesID(set.species); if (id)self.rosterExpandedSpecies(id).forEach(function (form) {if (!group.species.includes(form))group.species.push(form);});});
		data.selected = group.id; this.saveRosterProfiles(data); this.profileMemberSearch = ''; this.showToolsManager(); this.$('.roster-species-search').focus();
	};
})(jQuery);

// Phone editing uses the existing picker and forms as a focused, reversible view.
(function () {
	var p = window.TeambuilderRoom.prototype;
	p.mobileBuilderView = function (open) {
		if (!(window.matchMedia && window.matchMedia('(max-width:639px)').matches)) return;
		var entering = open && !this.$('.mobile-picker-open').length;
		this.$('.editing-set').toggleClass('mobile-picker-open', open);
		if (!open) return;
		if (!this.$('.teambuilder-results .picker-return-bar').length) {
			this.$('.teambuilder-results').prepend('<div class="picker-return-bar"><button type="button" class="button" name="returnToPokemonEditor">Back to Pokémon</button></div>');
		}
		this.$('.picker-return-bar').show();
		this.$('.teambuilder-results').attr('aria-label', 'Edit ' + (this.curChartType || 'Pokémon'));
		if (entering) this.$el.scrollTop(0);
		var search = this.$('.picker-search-input')[0];
		if (search && this.curChartType in this.searchChartTypes) search.focus({preventScroll: true});
	};
	['chartFocus', 'stats', 'details'].forEach(function (name) {
		var original = p[name];
		p[name] = function () {var result = original.apply(this, arguments); if (!this.mobileReturning) this.mobileBuilderView(true); return result;};
	});
	var back = p.returnToPokemonEditor;
	p.returnToPokemonEditor = function () {
		this.mobileReturning = true;
		try {
			var field = this.curChartName;
			if (this.$('.mobile-picker-open').length && this.curSet && /^(pokemon|item|ability|move[1-4])$/.test(field)) {
				var value = field === 'pokemon' ? this.curSet.species : this.curSet[field];
				if (field.startsWith('move')) value = (this.curSet.moves || [])[Number(field.slice(-1)) - 1];
				this.$('input[name=' + field + ']').val(value || '');
			}
			this.mobileBuilderView(false);
			return back.apply(this, arguments);
		} finally {
			this.mobileReturning = false;
		}
	};
	p.mobileBuilderEscape = function (event) {
		if (!(window.matchMedia && window.matchMedia('(max-width:639px)').matches)) return;
		if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || app.popups.length || event.target.tagName === 'SELECT') return;
		if (!this.$('.mobile-picker-open').length) return;
		event.preventDefault(); this.returnToPokemonEditor();
	};
	var showToolsManager = p.showToolsManager;
	p.showToolsManager = function () {var entering = !this.toolsView; var result = showToolsManager.apply(this, arguments); if (entering && (window.matchMedia && window.matchMedia('(max-width:639px)').matches)) this.$el.scrollTop(0); return result;};
	var selectPokemon = p.selectPokemon;
	p.selectPokemon = function () {
		if (!(window.matchMedia && window.matchMedia('(max-width:639px)').matches)) return selectPokemon.apply(this, arguments);
		this.mobileReturning = true;
		try {var result = selectPokemon.apply(this, arguments); this.mobileBuilderView(false); if (document.activeElement && document.activeElement.classList.contains('chartinput')) document.activeElement.blur(); return result;} finally {this.mobileReturning = false;}
	};
	p.events['keydown .teambuilder-results'] = 'mobileBuilderEscape';
})();

(function () {
	var p = window.TeambuilderRoom.prototype, original = p.updateTeamView;
	p.mobileTeamOverview = function () {
		if (!(window.matchMedia && window.matchMedia('(max-width:639px)').matches) || !this.curTeam || this.curSet) return;
		var room = this;
		this.$('.team-view .teamchart > li').each(function () {
			var row = $(this), input = row.find('input[name=pokemon]');
			if (!input.length || row.find('.mobile-team-slot').length) return;
			var index = Number(this.value), set = room.curSetList[index]; if (!set) return;
			var choice = $('<button type="button" class="button mobile-team-slot" name="selectPokemon"></button>').val(index);
			choice.append($('<span class="picon" aria-hidden="true"></span>').attr('style', Dex.getPokemonIcon(/^(politoed|poliwrath)(rejuv)?$/.test(toID(set.species)) ? Dex.getAbilityFormPreviewSet(set) : set.species)));
			choice.append($('<span class="mobile-slot-name"></span>').text((index + 1) + '. ' + (set.name || set.species)));
			choice.append($('<small></small>').text([set.species, set.item || 'No item'].join(' · ')));
			choice.attr('aria-label', 'Edit slot ' + (index + 1) + ': ' + (set.name || set.species));
			row.addClass('mobile-team-summary').prepend(choice);
		});
	};
	p.updateTeamView = function () {var result = original.apply(this, arguments); this.mobileTeamOverview(); return result;};
	var phone = window.matchMedia && window.matchMedia('(max-width:639px)');
	function onWidthChange(event) {
		var room = app.rooms.teambuilder;
		if (event.matches && room) room.mobileTeamOverview();
	}
	if (phone && phone.addEventListener) phone.addEventListener('change', onWidthChange);
	else if (phone && phone.addListener) phone.addListener(onWidthChange);
})();

// Local profile membership batches: previews never edit teams or saved sets.
(function () {
	if (!window.TeambuilderRoom || !window.TeambuilderTools || typeof BattleLog === 'undefined') return;
	var p = window.TeambuilderRoom.prototype, T = window.TeambuilderTools;
	function esc(value) {return BattleLog.escapeHTML(value);}
	T.planGroupBatch = function (group, mode, incoming, selected) {
		if (!group || !['add', 'selected', 'all', 'remove'].includes(mode)) throw new Error('Choose a group and action.');
		var original = Array.from(new Set(group.species)), additions = Array.from(new Set(incoming)), chosen = new Set(selected || []);
		if (mode === 'selected' && (!chosen.size || Array.from(chosen).some(function (id) {return !original.includes(id);}))) throw new Error('Select the members to replace.');
		var kept = original.filter(function (id) {return Dex.isSpeciesHidden(id) || (mode === 'remove' ? !additions.includes(id) : mode !== 'all' && (mode !== 'selected' || !chosen.has(id)));});
		var next = Array.from(new Set(kept.concat(mode === 'remove' ? [] : additions)));
		return {species:next, added:next.filter(function (id) {return !original.includes(id);}), removed:original.filter(function (id) {return !next.includes(id);})};
	};
	T.applyGroupBatch = function (pending, prefs, selectedProfile) {
		var groups = prefs.rosterprofiles, names = prefs.pokemontools, profile = names && names.nicknames.find(function (n) {return n.id === selectedProfile;});
		var group = groups && groups.profiles.find(function (g) {return g.id === pending.groupId;});
		if (!profile || profile.id !== pending.profileId || profile.rosterProfile !== pending.groupId || !group || JSON.stringify(group.species) !== pending.before) throw new Error('This group changed. Preview the batch again.');
		var next = T.clone(prefs), target = next.rosterprofiles.profiles.find(function (g) {return g.id === pending.groupId;});
		target.species = pending.plan.species.slice();
		return next;
	};
	p.dismissLibraryUndo = function () {this.libraryUndo = null; this.$('.library-undo').remove();};
	var undoLibrary = p.undoLibraryChange;
	p.undoLibraryChange = function () {
		if (Storage.prefs.queue && Storage.prefs.queue.length) return app.addPopupMessage('Please wait for the current save, then try Undo again.');
		try {var latest = window.localStorage && JSON.parse(window.localStorage.getItem('showdown_prefs')); if (latest) Storage.prefs.data = latest;} catch (error) {return app.addPopupMessage('Could not check saved data. Nothing was overwritten.');}
		return undoLibrary.apply(this, arguments);
	};
	var show = p.showToolsManager;
	p.showToolsManager = function () {
		show.apply(this, arguments); this.groupBatchPreview = null;
		if (this.librarySection === 'sets' || !this.nicknameGroupProfile()) return;
		this.$('.profile-membership-note').after('<div class="group-batch-tools"><button type="button" class="button" name="openGroupBatch">Edit roster</button><div class="group-batch-editor" hidden><label>Action <select class="group-batch-mode"><option value="check">Choose members</option><option value="all">Replace whole group</option><option value="selected">Replace selected members</option><option value="add">Add members</option><option value="remove">Remove members</option></select></label><fieldset class="group-batch-members" hidden><legend>Keep checked members</legend></fieldset><label><span class="batch-prompt">Pokémon</span><textarea class="textbox group-batch-text" rows="4" placeholder="One Pokémon per line"></textarea></label><small>Base species include matching Megas and Gmax forms. Saved names are kept by species.</small><p><button type="button" class="button" name="previewGroupBatch">Preview changes</button> <button type="button" class="button" name="cancelGroupBatch">Cancel</button></p><div class="group-batch-preview" aria-live="polite"></div></div></div>');
	};
	p.openGroupBatch = function () {
		this.saveNicknameDraft(); var group = this.nicknameGroupProfile(); if (!group) return;
		var members = group.species.filter(function (id) {return !Dex.isSpeciesHidden(id);});
		this.$('.group-batch-editor').prop('hidden', false); this.$('.group-batch-text').val(members.map(function (id) {return Dex.species.get(id).name;}).join('\n'));
		this.$('.group-batch-members').html('<legend>Members to replace</legend>' + Array.from(new Set(members)).map(function (id) {return '<label class="group-batch-choice"><input type="checkbox" class="group-batch-member" value="' + esc(id) + '" /> ' + esc(Dex.species.get(id).name) + '</label>';}).join(''));
		this.$('.group-batch-mode').val('check');
		this.groupBatchModeChange();
		this.$('.group-batch-mode').focus();
	};
	p.groupBatchModeChange = function () {
		var mode = this.$('.group-batch-mode').val(), check = mode === 'check';
		this.$('.group-batch-members').prop('hidden', !check && mode !== 'selected');
		this.$('.group-batch-members legend').text(check ? 'Keep checked Pokémon' : 'Members to replace');
		this.$('.group-batch-member').prop('checked', check);
		this.$('.batch-prompt').text(check ? 'Add Pokémon (optional)' : 'Pokémon');
		var members = this.nicknameGroupProfile().species.filter(function (id) {return !Dex.isSpeciesHidden(id);});
		this.$('.group-batch-text').val(mode === 'all' ? members.map(function (id) {return Dex.species.get(id).name;}).join('\n') : '');
		this.groupBatchEdited();
	};
	p.groupBatchEdited = function () {this.groupBatchPreview = null; this.$('.group-batch-preview').empty();};
	p.cancelGroupBatch = function () {
		this.groupBatchPreview = null; this.$('.group-batch-editor').prop('hidden', true); this.$('.group-batch-choice').remove(); this.$('[name=openGroupBatch]').focus();
	};
	p.previewGroupBatch = function () {
		this.saveNicknameDraft(); this.groupBatchPreview = null;
		try {
			var data = this.toolsData(), group = this.nicknameGroupProfile(), text = this.$('.group-batch-text').val() || '', parsed = this.parseRosterImport(text), mode = this.$('.group-batch-mode').val();
			if (parsed.unknown.length) throw new Error('Unknown Pokémon: ' + parsed.unknown.join(', '));
			var selected = this.$('.group-batch-member:checked').map(function () {return this.value;}).get(), plan = mode === 'check' ?
				T.planGroupBatch(group, 'all', selected.concat(parsed.species), []) :
				T.planGroupBatch(group, mode, parsed.species, selected);
			if (!plan.added.length && !plan.removed.length) throw new Error('No membership changes.');
			this.groupBatchPreview = {profileId:data.selectedNickname, groupId:group.id, before:JSON.stringify(group.species), plan:plan};
			var names = function (ids) {return ids.map(function (id) {return esc(Dex.species.get(id).name);}).join(', ') || 'None';};
			this.$('.group-batch-preview').html('<h4>' + esc(group.name) + ' · ' + plan.species.filter(function (id) {return !Dex.isSpeciesHidden(id);}).length + ' members after applying</h4><p><strong>Remove:</strong> ' + names(plan.removed) + '</p><p><strong>Add:</strong> ' + names(plan.added) + '</p><p class="tools-note">Other groups, saved names and teams stay unchanged.</p><button type="button" class="button" name="applyGroupBatch">Apply changes</button>');
		} catch (error) {this.$('.group-batch-preview').text(error.message);}
	};
	p.applyGroupBatch = function () {
		if (Storage.prefs.queue && Storage.prefs.queue.length) return this.$('.group-batch-preview').text('Please wait for the current save, then try again.');
		var pending = this.groupBatchPreview; if (!pending) return;
		try {
			var latest = JSON.parse(window.localStorage.getItem('showdown_prefs')) || T.clone(Storage.prefs.data), key = T.teamKey(this.curTeam);
			var stored = latest.pokemontools, selected = key ? stored && stored.teamProfiles && stored.teamProfiles[key] && stored.teamProfiles[key].id : stored && stored.selectedNickname;
			var next = T.applyGroupBatch(pending, latest, selected);
			window.localStorage.setItem('showdown_prefs', JSON.stringify(next)); Storage.prefs.data = next;
			this.groupBatchPreview = null; this.showToolsManager(); this.$('.roster-edit-status').text('Group updated. Saved names kept.');
		} catch (error) {if (latest) Storage.prefs.data = latest; this.groupBatchPreview = null; this.$('.group-batch-preview').text(error.message || 'Could not save. No batch changes applied.');}
	};
	p.events['change .group-batch-mode'] = 'groupBatchModeChange';
	p.events['input .group-batch-text'] = 'groupBatchEdited';
	p.events['change .group-batch-member'] = 'groupBatchEdited';
})();
// One local Profiles selection flow for lists, nicknames and team application.
(function () {
	'use strict';
	if (!window.TeambuilderRoom || !window.TeambuilderTools) return;
	var p = window.TeambuilderRoom.prototype, T = window.TeambuilderTools;
	function esc(value) {return BattleLog.escapeHTML(value);}
	T.planProfileTeam = function (group, profile, selected, current, capacity) {
		if (!group || !profile || profile.rosterProfile !== group.id) throw new Error('Choose a profile first.');
		var ids = Array.from(new Set(selected || []));
		if (!ids.length || ids.length > capacity) throw new Error('Select between 1 and ' + capacity + ' members.');
		// Clone together while disguise targets still refer to the original teammates.
		var copies = Storage.cloneTeam(current);
		var planned = ids.map(function (id) {
			var species = Dex.species.get(id);
			if (!species.exists || Dex.isSpeciesHidden(species.id) || !group.species.includes(species.id)) throw new Error('The profile changed. Select its current members again.');
			var existing = copies.find(function (set) {return T.id(set.species) === species.id;});
			var set = existing || {species:species.name, name:'', ability:Object.values(species.abilities)[0] || '', moves:[]};
			T.applyNickname(set, profile, Dex, true);
			return set;
		});
		planned.forEach(function (set) {
			Storage.setInitialDisguise(set, planned, Storage.getInitialDisguiseSlot(set, planned));
		});
		return planned;
	};
	T.profileTeamRevision = function (group, profile, team) {
		return JSON.stringify([group.id, group.species, T.nicknameState(profile), team]);
	};
	var show = p.showToolsManager, refresh = p.refreshNicknameGroup;
	p.refreshProfileSelection = function () {
		this.$('.profile-selection-actions, .profile-team-preview, .profile-roster-state, .profile-select-member, .profile-team-undo').remove();
		if (!this.toolsView || this.librarySection === 'sets') return;
		var data = this.toolsData(), profile = data.nicknames.find(function (n) {return n.id === data.selectedNickname;}), group = this.nicknameGroupProfile();
		if (!profile || !group) return;
		if (!this.profileSelections) this.profileSelections = Object.create(null);
		var selected = this.profileSelections[profile.id] || (this.profileSelections[profile.id] = []);
		selected = this.profileSelections[profile.id] = selected.filter(function (id) {return !Dex.isSpeciesHidden(id) && group.species.includes(id);});
		this.$('.nickname-row[data-group-entry]').each(function () {
			var row = $(this), id = T.id(row.find('.nickname-species').val());
			if (Dex.isSpeciesHidden(id) || !group.species.includes(id)) return;
			row.addClass('profile-member-row').prepend('<input type="checkbox" class="profile-select-member" value="' + esc(id) + '" aria-label="Select ' + esc(Dex.species.get(id).name) + ' for team"' + (selected.includes(id) ? ' checked' : '') + ' />');
		});
		this.$('.nickname-rows').after('<div class="profile-selection-actions"><span class="profile-selection-count" role="status">' + selected.length + ' selected</span><button type="button" class="button" name="selectAllProfileMembers">Select all</button><button type="button" class="button" name="clearProfileSelection">Clear</button><button type="button" class="button" name="previewSelectedProfileTeam"' + (!this.curTeam || !selected.length ? ' disabled' : '') + '>Preview team</button></div><div class="profile-team-preview" aria-live="polite"></div>');
		this.$('.profile-member-remove').text('Remove');
		this.$('.library-local-note').text('Personal names and sets are saved in this browser.');
		var legacyApply = this.$('.library-apply-step');
		if (legacyApply.length && !legacyApply.parent().hasClass('profile-rename-existing')) legacyApply.wrap('<details class="library-secondary profile-rename-existing"><summary>Rename the current team only</summary></details>');
		if (this.profileTeamUndo) this.$('.profile-selection-actions').append('<button type="button" class="button profile-team-undo" name="undoSelectedProfileTeam">Undo team replacement</button>');
		this.pendingSelectedProfileTeam = null;
		if (this.$('.simple-profiles').length) this.simplifyProfileEditor();
	};
	p.showToolsManager = function () {
		var result = show.apply(this, arguments);
		if (this.librarySection !== 'sets') {
			p.refreshProfileSelection.call(this);
			this.simplifyProfileEditor();
		}
		return result;
	};
	p.simplifyProfileEditor = function () {
		var panel = this.$('.library-names');
		if (!panel.length) return;
		this.$('.local-tools-manager').addClass('simple-profiles');
		panel.find('> header h3').text('Nickname profiles');
		panel.find('> header p, .library-step > h4, .profile-membership-note, .nickname-empty-hint').hide();
		var picker = panel.find('.library-profile-picker');
		var editor = panel.find('.nickname-rows').closest('.library-step');
		if (!editor.length) return;
		var options = panel.find('.simple-profile-options');
		if (!options.length) options = $('<details class="library-secondary simple-profile-options"><summary>More options &amp; imports</summary></details>').appendTo(panel);
		// Keep all stored settings and advanced actions, but take them out of the editing path.
		panel.find('.library-step > details.library-secondary, .profile-view-options').not(options).appendTo(options);
		panel.find('.auto-nickname, .roster-profile-filter, .nickname-add-members').closest('label').appendTo(options);
		panel.find('.library-step > .tools-note').appendTo(options);
		var paste = options.find('details').filter(function () {return $(this).find('.nickname-paste').length;});
		paste.insertBefore(editor.find('.nickname-rows')).children('summary').text('Paste names');
		var tools = editor.find('.library-row-tools');
		tools.find('.roster-species-search').closest('label').appendTo(options);
		tools.find('.roster-species-matches').appendTo(options);
		panel.find('.group-batch-tools').appendTo(options);
		tools.find('.nickname-search').show().attr('placeholder', 'Filter saved Pokémon or nicknames').attr('aria-label', 'Filter profile entries');
		var save = editor.find('.library-save-actions');
		save.find('[name=addNicknameRow]').text('Add Pokémon').appendTo(tools);
		panel.find('[name=addTeamProfileMembers]').text('Add team Pokémon').appendTo(tools);
		var apply = panel.find('.library-apply-step');
		apply.find('.nickname-replace').closest('label').appendTo(options);
		apply.find('[name=applyNicknameToTeam]').appendTo(save);
		save.find('[name=saveNicknameMappings]').text('Save profile');
		save.find('[name=applyNicknameToTeam]').text('Save & preview team').addClass('button-primary').attr('title', this.curTeam ? 'Save this profile, then review names and appearance for the whole team' : 'Open a team to apply this profile');
		save.find('.nickname-save-status').appendTo(save);
		apply.hide();
		panel.find('.profile-rename-existing').hide();
		save.appendTo(editor);
		var build = panel.find('.simple-profile-build');
		if (!build.length) build = $('<details class="library-secondary simple-profile-build"><summary>Build a team from this profile</summary></details>').appendTo(panel);
		panel.find('.profile-selection-actions, .profile-team-preview').appendTo(build);
		picker.find('[name=newUnifiedProfile]').text('New profile');
		// Keep profile rules separate from everyday naming.
		var settings = panel.find('.simple-profile-settings');
		if (!settings.length) {
			var rules = $('<details class="roster-settings"><summary>Settings</summary></details>').insertAfter(picker);
			settings = $('<div class="simple-profile-settings"></div>').appendTo(rules);
			settings.prepend(picker.find('button'));
			var filters = $('<div class="roster-filters" role="group" aria-label="Show roster entries">' +
				'<button name="rosterFilter" value="all">Everyone</button><button name="rosterFilter" value="team">Team only</button>' +
				'<button name="rosterFilter" value="unnamed">Unnamed</button><input class="nickname-unnamed" type="checkbox" hidden /></div>');
			filters.insertAfter(tools);
			$('<p class="roster-no-results" hidden>No matches. Try a different filter or name.</p>').insertAfter(filters);
			tools.find('[name=addNicknameRow]').text('+ Add');
			picker.closest('.library-step').addClass('roster-toolbar');
			editor.addClass('roster-editor');
		}
		settings.prepend(panel.find('[name=renameToolEntry]').filter(function () {return this.value.indexOf('nickname:') === 0;}));
		settings.append(tools.find('[name=addTeamProfileMembers]'));
		panel.find('.group-batch-tools').insertAfter(picker);
		picker.find('.nickname-profile-choice').attr('title', 'Switch profile');
		panel.find('.nickname-shiny, .nickname-gendered, .auto-nickname, .nickname-replace').closest('label').appendTo(settings);
		panel.find('.nickname-team-only').closest('label').hide();
		panel.find('.nickname-shiny option[value=""]').text('Keep current');
		panel.find('.nickname-shiny option[value="yes"]').text('All shiny');
		panel.find('.nickname-shiny option[value="no"]').text('All non-shiny');
		panel.find('.nickname-gender option[value=""]').text('Any gender');

		var context = panel.find('.simple-profile-context');
		if (!context.length) context = $('<p class="simple-profile-context tools-note"></p>').insertBefore(save);
		context.text(this.curTeam ? 'Team · ' + this.curTeam.name : 'Open a team to apply saved names.').prependTo(save);
		tools.find('.nickname-search').attr('placeholder', 'Find Pokémon or nickname');
		panel.find('details').filter(function () {return $(this).children('.nickname-paste').length;}).appendTo(options);
		save.find('[name=saveNicknameMappings]').text('Save');
		save.find('[name=applyNicknameToTeam]').text('Save & preview');
		this.$('.simple-profiles .library-tabs [value=names]').text('Roster');
		this.$('.simple-profiles .library-topbar [name=back]').first().text('← Builder');
		this.$('.simple-profiles .library-heading [name=showLibraryBackup]').appendTo(settings);
		var team = new Set((this.curSetList || []).map(function (set) {return T.id(set.species);}));
		panel.find('.nickname-row:not(.nickname-head)').each(function () {
			var row = $(this), species = Dex.species.get(row.find('.nickname-species').val());
			if (!species.exists) return;
			var icon = row.find('.roster-icon');
			if (!icon.length) icon = $('<span class="roster-icon" aria-hidden="true"></span>').prependTo(row);
			icon.attr('style', Dex.getPokemonIcon(species.name).replace(Dex.resourcePrefix + 'sprites/', '/sprites/'));
			row.toggleClass('roster-on-team', team.has(species.id));
			row.find('.roster-species-name').remove();
			if (row.is('[data-group-entry]')) {
				$('<span class="roster-species-name"></span>').text(species.name).insertAfter(row.find('.nickname-species'));
			}
			row.find('.nickname-value').attr('aria-label', 'Nickname for ' + species.name);
			row.find('.profile-member-remove').text('−').attr('title', 'Remove ' + species.name + ' from roster, retaining its name');
		});
		this.filterNicknameRows();
		panel.find('.roster-species-search').attr('placeholder', 'Search to add a Pokémon');
		panel.find('[name=removeNicknameRow], .profile-member-remove').attr('title', function () {return $(this).hasClass('profile-member-remove') ? 'Remove Pokémon from this profile; keep its saved nickname' : 'Clear nickname';});
	};
	p.refreshNicknameGroup = function () {var result = refresh.apply(this, arguments); p.refreshProfileSelection.call(this); return result;};
	p.rosterFilter = function (mode) {
		this.$('.nickname-team-only').prop('checked', mode === 'team');
		this.$('.nickname-unnamed').prop('checked', mode === 'unnamed');
		this.filterNicknameRows();
	};
	p.toggleProfileTeamMember = function (event) {
		var profile = this.toolsData().selectedNickname, ids = this.profileSelections[profile] || [], id = event.currentTarget.value;
		this.profileSelections[profile] = event.currentTarget.checked ? Array.from(new Set(ids.concat(id))) : ids.filter(function (value) {return value !== id;});
		this.$('.profile-select-member').filter(function () {return this.value === id;}).prop('checked', event.currentTarget.checked);
		this.pendingSelectedProfileTeam = null; this.$('.profile-team-preview').empty();
		this.$('.profile-selection-count').text(this.profileSelections[profile].length + ' selected');
		this.$('[name=previewSelectedProfileTeam]').prop('disabled', !this.curTeam || !this.profileSelections[profile].length);
	};
	p.selectAllProfileMembers = function () {
		var group = this.nicknameGroupProfile(); if (!group) return;
		this.profileSelections[this.toolsData().selectedNickname] = group.species.slice(); this.refreshProfileSelection();
	};
	p.clearProfileSelection = function () {this.profileSelections[this.toolsData().selectedNickname] = []; this.refreshProfileSelection();};
	p.previewSelectedProfileTeam = function () {
		if (!this.curTeam || !this.saveNicknameMappings(this.previewSelectedProfileTeam.bind(this))) return;
		var data = this.toolsData(), profile = data.nicknames.find(function (n) {return n.id === data.selectedNickname;}), group = this.nicknameGroupProfile();
		try {
			var before = Storage.packTeam(this.curSetList), ids = this.profileSelections[profile.id] || [];
			var sets = T.planProfileTeam(group, profile, ids, this.curSetList, this.curTeam.capacity || 6);
			this.pendingSelectedProfileTeam = {profileId:profile.id, team:this.curTeam, savedTeam:this.curTeam.team, before:before, sets:sets, revision:T.profileTeamRevision(group, profile, before)};
			this.$('.profile-team-preview').html('<p><strong>Replace this team with ' + sets.length + ' selected Pokémon</strong></p><ol>' + sets.map(function (set) {return '<li>' + esc(set.name || set.species) + (set.name && set.name !== set.species ? ' · ' + esc(set.species) : '') + (!(set.moves || []).length ? ' <small>· choose moves</small>' : '') + '</li>';}).join('') + '</ol><p class="tools-note">Matching team builds are kept. Saved sets and other profiles stay unchanged.</p><button type="button" class="button" name="applySelectedProfileTeam">Apply selected team</button> <button type="button" class="button" name="cancelSelectedProfileTeam">Cancel</button>');
		} catch (error) {this.$('.profile-team-preview').text(error.message);}
	};
	p.cancelSelectedProfileTeam = function () {this.pendingSelectedProfileTeam = null; this.$('.profile-team-preview').empty(); this.$('[name=previewSelectedProfileTeam]').focus();};
	p.saveProfileTeamSnapshot = function (sets, completed) {
		if (this.profileTeamSaving) return;
		var self = this, team = this.curTeam, before = team.team, previous = this.curSetList;
		var packed = Storage.packTeam(sets), operation = {};
		this.profileTeamSaving = operation;
		var controls = this.$('input, select, textarea, button').filter(':enabled').prop('disabled', true);
		var finish = function (ok) {
			if (self.profileTeamSaving !== operation) return;
			self.profileTeamSaving = null; controls.prop('disabled', false);
			if (!ok) return app.addPopupMessage('The save was not confirmed. Your team and proposed changes are kept here. Allow storage or free up space, then retry. If another tab changed your teams, reload this page first.');
			// A late acknowledgement must not replace edits made after leaving this view.
			if (team.team !== before || Storage.teams.indexOf(team) < 0) return;
			team.team = packed; team.iconCache = '';
			if (self.curTeam !== team || self.curSetList !== previous) return;
			Storage.activeSetList = self.curSetList = sets; self.curSet = null; self.curSetLoc = -1;
			completed(); self.saveFlag = true; self.saveTeamToolBindings(); self.update();
		};
		try {Storage.saveTeamSnapshot(team, packed, finish);} catch (error) {finish(false);}
	};
	p.applySelectedProfileTeam = function () {
		if (this.profileTeamSaving) return;
		if (Storage.prefs.queue && Storage.prefs.queue.length) return this.$('.profile-team-preview').text('Please wait for the current save, then try again.');
		var pending = this.pendingSelectedProfileTeam; if (!pending || !this.curTeam) return;
		try {var latestPrefs = JSON.parse(window.localStorage.getItem('showdown_prefs')); if (latestPrefs) Storage.prefs.data = latestPrefs;} catch (error) {return this.$('.profile-team-preview').text('Could not verify saved data. Nothing changed.');}
		var data = this.toolsData(), profile = data.nicknames.find(function (n) {return n.id === data.selectedNickname;}), group = this.nicknameGroupProfile();
		if (!profile || !group || pending.savedTeam !== this.curTeam.team || pending.team !== this.curTeam || pending.profileId !== profile.id || pending.revision !== T.profileTeamRevision(group, profile, Storage.packTeam(this.curSetList))) return this.$('.profile-team-preview').text('The team, names or roster changed. Preview again before applying.');
		var self = this, sets = Storage.cloneTeam(pending.sets);
		this.saveProfileTeamSnapshot(sets, function () {
			self.profileTeamUndo = {team:pending.team, before:pending.before, after:Storage.packTeam(sets)};
			self.toolsView = false; self.profilesView = false; self.pendingSelectedProfileTeam = null;
		});
	};
	p.undoSelectedProfileTeam = function () {
		if (this.profileTeamSaving) return;
		var undo = this.profileTeamUndo; if (!undo || undo.team !== this.curTeam || Storage.packTeam(this.curSetList) !== undo.after) return app.addPopupMessage('The team changed afterward. Nothing was overwritten.');
		var self = this;
		this.saveProfileTeamSnapshot(Storage.unpackTeam(undo.before), function () {self.profileTeamUndo = null;});
	};
	var saveDraft = p.saveNicknameDraft;
	p.saveNicknameDraft = function () {var result = saveDraft.apply(this, arguments); if (this.pendingSelectedProfileTeam) {this.pendingSelectedProfileTeam = null; this.$('.profile-team-preview').empty();} return result;};
	p.events['change .profile-select-member'] = 'toggleProfileTeamMember';
})();

// Keep the roster action bar above keyboards that shrink only the visual viewport.
(function () {
	if (typeof window === 'undefined' || !window.visualViewport || typeof document === 'undefined') return;
	var viewport = window.visualViewport;
	function reposition() {
		var offset = viewport.scale === 1 ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop) : 0;
		document.documentElement.style.setProperty('--roster-keyboard', offset + 'px');
	}
	viewport.addEventListener('resize', reposition);
	viewport.addEventListener('scroll', reposition);
})();

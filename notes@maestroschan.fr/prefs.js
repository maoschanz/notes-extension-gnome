// notes@maestroschan.fr/prefs.js
// GPL v3
// Copyright 2018-2021 Romain F. T.

import GObject from 'gi://GObject';
import Adw from 'gi://Adw';
import Gtk from 'gi://Gtk';
import Gdk from 'gi://Gdk';
import GdkPixbuf from 'gi://GdkPixbuf';
import GLib from 'gi://GLib';

import {ExtensionPreferences, gettext as _} from 'resource:///org/gnome/Shell/Extensions/js/extensions/prefs.js';

//------------------------------------------------------------------------------

export default class NotesPreferences extends ExtensionPreferences {
	fillPreferencesWindow(window) {
		const settings = this.getSettings();
		const builder = new Gtk.Builder();
		builder.add_from_file(this.path + '/prefs.ui');

		const prefsStack = builder.get_object('prefs_stack');

		this._buildSettingsPage(builder, settings);
		this._buildHelpPage(builder, settings);
		this._buildAboutPage(builder);

		// Adw.PreferencesWindow.add() only accepts Adw.PreferencesPage, so the
		// notebook built by the .ui file has to be wrapped into one.
		const page = new Adw.PreferencesPage({
			title: this.metadata.name,
		});
		const group = new Adw.PreferencesGroup();
		const row = new Adw.ActionRow();

		prefsStack.set_hexpand(true);
		prefsStack.set_vexpand(true);

		row.add_suffix(prefsStack);
		group.add(row);
		page.add(group);
		window.add(page);
	}

	_buildSettingsPage(builder, settings) {
		const RELOAD_TEXT = _("Modifications will be effective after reloading the extension.");

		// Position of the notes (layer)
		const radioBtn1 = builder.get_object('radio1');
		const radioBtn2 = builder.get_object('radio2');
		const radioBtn3 = builder.get_object('radio3');

		switch (settings.get_string('layout-position')) {
			case 'above-all':
				radioBtn1.set_active(true);
				break;
			case 'on-background':
				radioBtn2.set_active(true);
				break;
			case 'cycle-layers':
				radioBtn3.set_active(true);
				break;
			default:
				break;
		}

		this._connectRadioBtn('above-all', radioBtn1, settings);
		this._connectRadioBtn('on-background', radioBtn2, settings);
		this._connectRadioBtn('cycle-layers', radioBtn3, settings);

		//----------------------------------------------------------------------

		const focusSwitch = builder.get_object('focus_switch');
		focusSwitch.set_active(settings.get_boolean('auto-focus'));
		focusSwitch.connect('notify::active', (widget) => {
			settings.set_boolean('auto-focus', widget.active);
		});

		//----------------------------------------------------------------------

		// The "hide icon" switch has to be built before the keybinding switch
		const hideSwitch = builder.get_object('hide_switch');
		hideSwitch.set_active(settings.get_boolean('hide-icon'));
		hideSwitch.connect('notify::active', (widget) => {
			settings.set_boolean('hide-icon', widget.active);
		});

		//----------------------------------------------------------------------

		// Context: %s will be replaced with the default keyboard shortcut
		let defaultKbsLabel = _("Default value is %s");
		defaultKbsLabel = defaultKbsLabel.replace('%s', "<Super><Alt>n");

		// Text entry
		const keybindingEntry = builder.get_object('keybinding_entry');
		keybindingEntry.set_sensitive(settings.get_boolean('use-shortcut'));
		keybindingEntry.set_tooltip_text(defaultKbsLabel);

		builder.get_object('default-kbs-help-1').set_label(defaultKbsLabel);
		builder.get_object('default-kbs-help-2').set_label(RELOAD_TEXT);

		const shortcut = settings.get_strv('notes-kb-shortcut');
		if (shortcut && shortcut.length > 0) {
			keybindingEntry.text = shortcut[0];
		}

		// "Apply" button
		const keybindingButton = builder.get_object('keybinding_button');
		keybindingButton.set_sensitive(settings.get_boolean('use-shortcut'));

		keybindingButton.connect('clicked', () => {
			settings.set_strv('notes-kb-shortcut', [keybindingEntry.text]);
		});

		// "Enable shortcut" switch
		const keybindingSwitch = builder.get_object('keybinding_switch');
		keybindingSwitch.set_active(settings.get_boolean('use-shortcut'));

		keybindingSwitch.connect('notify::active', (widget) => {
			settings.set_boolean('use-shortcut', widget.active);
			keybindingEntry.sensitive = widget.active;
			keybindingButton.sensitive = widget.active;
			hideSwitch.sensitive = widget.active;
		});

		//----------------------------------------------------------------------

		// The default color of the very first note
		const colorBtn = builder.get_object('default_rgb_btn');
		const colorArray = settings.get_strv('first-note-rgb');
		const rgba = new Gdk.RGBA();
		rgba.red = parseFloat(colorArray[0]);
		rgba.green = parseFloat(colorArray[1]);
		rgba.blue = parseFloat(colorArray[2]);
		rgba.alpha = 1.0;
		colorBtn.set_rgba(rgba);

		colorBtn.connect('color-set', (widget) => {
			const newRgba = widget.get_rgba();
			settings.set_strv('first-note-rgb', [
				newRgba.red.toString(),
				newRgba.green.toString(),
				newRgba.blue.toString()
			]);
		});
	}

	_connectRadioBtn(strId, widget, settings) {
		widget.connect('toggled', () => {
			if (widget.get_active()) {
				settings.set_string('layout-position', strId);
			}
		});
	}

	_buildHelpPage(builder, settings) {
		const helpUrl = this.metadata.url.toString() + "/blob/master/user-help/README.md";
		builder.get_object('help_btn').set_uri(helpUrl);

		const dataButton = builder.get_object('backup_btn');
		dataButton.connect('clicked', () => {
			const datadir = GLib.build_pathv('/', [GLib.get_user_data_dir(), 'notes@maestroschan.fr']);
			GLib.spawn_command_line_async('xdg-open ' + datadir);
		});

		const resetButton = builder.get_object('reset_btn');
		resetButton.connect('clicked', () => {
			settings.set_boolean('ugly-hack', !settings.get_boolean('ugly-hack'));
		});
	}

	_buildAboutPage(builder) {
		try {
			builder.get_object('about_icon').set_from_pixbuf(
				GdkPixbuf.Pixbuf.new_from_file_at_size(
					this.path + '/screenshots/about_picture.png', 163, 114
				)
			);
		} catch (e) {
			console.log('Could not load about picture: ' + e.message);
		}

		const extVersion = _("Version %s").replace('%s', this.metadata.version.toString());
		builder.get_object('label_version').set_label(extVersion);

		const translationCredits = builder.get_object('translation_credits').get_label();
		if (translationCredits === 'translator-credits') {
			builder.get_object('translation_label').set_label('');
			builder.get_object('translation_credits').set_label('');
		}

		const extReportUrl = this.metadata.url.toString();
		builder.get_object('report_link_button').set_uri(extReportUrl);
	}
}

//------------------------------------------------------------------------------

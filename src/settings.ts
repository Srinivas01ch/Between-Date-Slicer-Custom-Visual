"use strict";

import { formattingSettings } from "powerbi-visuals-utils-formattingmodel";

import FormattingSettingsCard = formattingSettings.SimpleCard;
import FormattingSettingsSlice = formattingSettings.Slice;
import FormattingSettingsModel = formattingSettings.Model;

// 1. Text & Input Settings
class SlicerSettingsCard extends FormattingSettingsCard {
    textSize = new formattingSettings.NumUpDown({
        name: "textSize",
        displayName: "Text Size",
        value: 12
    });

    inputWidth = new formattingSettings.NumUpDown({
        name: "inputWidth",
        displayName: "Input Width",
        value: 85
    });

    fontColor = new formattingSettings.ColorPicker({
        name: "fontColor",
        displayName: "Font Color",
        value: { value: "#000000" } 
    });

    background = new formattingSettings.ColorPicker({
        name: "background",
        displayName: "Background",
        value: { value: "#ffffff" } 
    });

    fontFamily = new formattingSettings.FontPicker({
        name: "fontFamily",
        displayName: "Font Family",
        value: "Segoe UI"
    });

    name: string = "slicerSettings"; 
    displayName: string = "Text & Input Settings";
    slices: Array<FormattingSettingsSlice> = [this.textSize, this.inputWidth, this.fontColor, this.background, this.fontFamily];
}

// 2. Slider Settings (NEW)
class SliderSettingsCard extends FormattingSettingsCard {
    barColor = new formattingSettings.ColorPicker({
        name: "barColor",
        displayName: "Bar Color",
        value: { value: "#2b84e6" } // Default Blue
    });

    handleColor = new formattingSettings.ColorPicker({
        name: "handleColor",
        displayName: "Handle Color",
        value: { value: "#ffffff" } // Default White
    });

    name: string = "sliderSettings";
    displayName: string = "Slider Settings";
    slices: Array<FormattingSettingsSlice> = [this.barColor, this.handleColor];
}

// Main Model
export class VisualFormattingSettingsModel extends FormattingSettingsModel {
    slicerSettings = new SlicerSettingsCard();
    sliderSettings = new SliderSettingsCard();
    cards = [this.slicerSettings, this.sliderSettings];
}
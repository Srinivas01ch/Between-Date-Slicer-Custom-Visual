/*
* Power BI Visual CLI
*
* Copyright (c) Microsoft Corporation
* All rights reserved.
* MIT License
*/
"use strict";

import powerbi from "powerbi-visuals-api";
import { FormattingSettingsService } from "powerbi-visuals-utils-formattingmodel";
import "./../style/visual.less";

import VisualConstructorOptions = powerbi.extensibility.visual.VisualConstructorOptions;
import VisualUpdateOptions = powerbi.extensibility.visual.VisualUpdateOptions;
import IVisual = powerbi.extensibility.visual.IVisual;
import { AdvancedFilter } from "powerbi-models"; 

import flatpickr from "flatpickr";
import Instance = flatpickr.Instance;
import * as noUiSlider from "nouislider";

import { VisualFormattingSettingsModel } from "./settings";

export class Visual implements IVisual {
    private target: HTMLElement;
    private host: powerbi.extensibility.visual.IVisualHost;
    private formattingSettings: VisualFormattingSettingsModel;
    private formattingSettingsService: FormattingSettingsService;

    // UI Elements
    private startInput: HTMLInputElement;
    private endInput: HTMLInputElement;
    private container: HTMLElement;
    private controlsRow: HTMLElement;
    private sliderContainer: HTMLElement;
    private separator: HTMLElement;
    private clearIcon: HTMLElement; 
    
    // Logic Instances
    private fpStart: Instance;
    private fpEnd: Instance;
    private slider: noUiSlider.API; 

    private targetColumn: any; 
    private minDate: Date | null = null;
    private maxDate: Date | null = null;

    private isInternalUpdate: boolean = false;
    private isFirstUpdate: boolean = true;

    constructor(options: VisualConstructorOptions) {
        this.host = options.host;
        this.target = options.element;
        this.formattingSettingsService = new FormattingSettingsService();

        // 1. Main Container
        this.container = document.createElement("div");
        this.container.className = "date-slicer-container";

        // 2. Controls Row
        this.controlsRow = document.createElement("div");
        this.controlsRow.className = "controls-row";
        
        const startGroup = this.createInputGroup("start-date");
        this.startInput = startGroup.querySelector("input");

        this.separator = document.createElement("span");
        this.separator.innerText = "-";
        this.separator.className = "separator";

        const endGroup = this.createInputGroup("end-date");
        this.endInput = endGroup.querySelector("input");

        this.clearIcon = document.createElement("span");
        this.clearIcon.className = "clear-icon";
        this.clearIcon.title = "Clear Filter";
        this.clearIcon.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`;

        this.controlsRow.appendChild(startGroup);
        this.controlsRow.appendChild(this.separator);
        this.controlsRow.appendChild(endGroup);
        this.controlsRow.appendChild(this.clearIcon);

        // 3. Slider Container
        this.sliderContainer = document.createElement("div");
        this.sliderContainer.className = "slider-container";

        // 4. Initialize Slider
        noUiSlider.create(this.sliderContainer, {
            start: [0, 100],
            connect: true,
            range: { 'min': 0, 'max': 100 },
            step: 86400000 
        });
        this.slider = (this.sliderContainer as any).noUiSlider;

        // 5. Append All
        this.container.appendChild(this.controlsRow);
        this.container.appendChild(this.sliderContainer);
        this.target.appendChild(this.container);

        // 6. Initialize Flatpickr
        const fpConfig = {
            dateFormat: "d/m/Y",
            allowInput: true,
            disableMobile: true,
            onChange: (selectedDates) => {
                if (!this.isInternalUpdate && selectedDates.length > 0) {
                    
                    // Force Local Midnight
                    const date = selectedDates[0];
                    date.setHours(0, 0, 0, 0);
                    
                    this.syncSliderToInputs();
                    this.updateFilter();
                }
            }
        };

        this.fpStart = flatpickr(this.startInput, fpConfig) as Instance;
        this.fpEnd = flatpickr(this.endInput, fpConfig) as Instance;

        // 7. Slider Listener
        this.slider.on('slide', (values) => {
            this.isInternalUpdate = true;
            
            const startMs = Number(values[0]);
            const endMs = Number(values[1]);
            
            const newStart = new Date(startMs);
            newStart.setHours(0, 0, 0, 0);

            const newEnd = new Date(endMs);
            newEnd.setHours(0, 0, 0, 0);

            this.fpStart.setDate(newStart, false);
            this.fpEnd.setDate(newEnd, false);
            
            this.isInternalUpdate = false;
        });

        this.slider.on('change', () => {
             this.updateFilter();
        });

        // 8. Clear Logic
        this.clearIcon.onclick = () => {
            if (this.minDate && this.maxDate) {
                this.minDate.setHours(0,0,0,0);
                this.maxDate.setHours(0,0,0,0);
                
                this.fpStart.setDate(this.minDate, false);
                this.fpEnd.setDate(this.maxDate, false);
                this.slider.set([this.minDate.getTime(), this.maxDate.getTime()]);
            } else {
                this.fpStart.clear();
                this.fpEnd.clear();
            }
            this.host.applyJsonFilter(null, "general", "filter", powerbi.FilterAction.merge);
        };
    }

    private createInputGroup(id: string): HTMLElement {
        const group = document.createElement("div");
        group.className = "input-group";
        const input = document.createElement("input");
        input.placeholder = "dd/mm/yyyy";
        input.className = "date-input";
        const icon = document.createElement("span");
        icon.className = "calendar-icon";
        icon.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>`;
        icon.onclick = () => { input.focus(); };
        group.appendChild(input);
        group.appendChild(icon);
        return group;
    }

    private syncSliderToInputs() {
        const start = this.fpStart.selectedDates[0];
        const end = this.fpEnd.selectedDates[0];
        if (start && end) {
            this.slider.set([start.getTime(), end.getTime()]);
        }
    }

    public update(options: VisualUpdateOptions) {
        this.formattingSettings = this.formattingSettingsService.populateFormattingSettingsModel(VisualFormattingSettingsModel, options.dataViews[0]);

        // Styles
        const settings = this.formattingSettings.slicerSettings;
        const fontSize = settings.textSize.value + "px";
        const width = settings.inputWidth.value + "px"; 
        const fontFamily = settings.fontFamily.value;
        const color = settings.fontColor.value.value;
        const background = settings.background.value.value;

        this.startInput.style.fontSize = fontSize;
        this.startInput.style.fontFamily = fontFamily;
        this.startInput.style.color = color;
        this.startInput.style.width = width; 
        this.startInput.parentElement.style.backgroundColor = background; 

        this.endInput.style.fontSize = fontSize;
        this.endInput.style.fontFamily = fontFamily;
        this.endInput.style.color = color;
        this.endInput.style.width = width; 
        this.endInput.parentElement.style.backgroundColor = background;

        this.separator.style.fontSize = fontSize;
        this.separator.style.fontFamily = fontFamily;
        this.separator.style.color = color;
        this.clearIcon.style.color = color; 

        // Slider Colors
        const sliderSettings = this.formattingSettings.sliderSettings;
        const barColor = sliderSettings.barColor.value.value;
        const handleColor = sliderSettings.handleColor.value.value;

        const connectBar = this.sliderContainer.querySelector('.noUi-connect') as HTMLElement;
        if (connectBar) connectBar.style.backgroundColor = barColor;

        const handles = this.sliderContainer.querySelectorAll('.noUi-handle');
        handles.forEach((handle: HTMLElement) => {
            handle.style.backgroundColor = handleColor;
            handle.style.borderColor = barColor; 
        });

        // Data Processing
        const dataView = options.dataViews && options.dataViews[0];
        if (!dataView || !dataView.categorical || !dataView.categorical.categories) return;

        const category = dataView.categorical.categories[0];
        const queryName = category.source.queryName; 
        const dotIndex = queryName.lastIndexOf('.'); 
        
        if (dotIndex !== -1) {
            const rawTable = queryName.substring(0, dotIndex);
            const rawColumn = queryName.substring(dotIndex + 1);
            this.targetColumn = {
                table: rawTable.replace(/^'|'$/g, ''), 
                column: rawColumn.replace(/^'|'$/g, '')
            };
        } else {
            this.targetColumn = { table: "", column: queryName };
        }

        const values = category.values;
        if (values && values.length > 0) {
            const firstVal = new Date(values[0].toString());
            this.minDate = firstVal;
            this.maxDate = firstVal;

            for (let i = 1; i < values.length; i++) {
                const d = new Date(values[i].toString());
                if (d < this.minDate) this.minDate = d;
                if (d > this.maxDate) this.maxDate = d;
            }
            
            // STRICT MIDNIGHT
            this.minDate.setHours(0,0,0,0);
            this.maxDate.setHours(0,0,0,0);

            if (this.minDate && this.maxDate) {
                this.slider.updateOptions({
                    range: {
                        'min': this.minDate.getTime(),
                        'max': this.maxDate.getTime()
                    }
                }, false);

                this.fpStart.set('minDate', this.minDate);
                this.fpStart.set('maxDate', this.maxDate);
                this.fpEnd.set('minDate', this.minDate);
                this.fpEnd.set('maxDate', this.maxDate);
            }
        }

        // First Load
        if (this.isFirstUpdate && this.minDate && this.maxDate) {
            this.fpStart.setDate(this.minDate, false);
            this.fpEnd.setDate(this.maxDate, false);
            this.syncSliderToInputs();
            this.isFirstUpdate = false; 
        }
        else if (this.minDate && this.fpStart.selectedDates.length === 0) {
            this.fpStart.setDate(this.minDate, false);
        }
        else if (this.maxDate && this.fpEnd.selectedDates.length === 0) {
            this.fpEnd.setDate(this.maxDate, false);
        }
        
        this.syncSliderToInputs();
    }

    private updateFilter() {
        if (!this.targetColumn) return;
        const startDate = this.fpStart.selectedDates[0];
        const endDate = this.fpEnd.selectedDates[0];

        if (startDate && endDate) {
            // Force Midnight
            startDate.setHours(0,0,0,0);
            endDate.setHours(0,0,0,0);
            
            // --- THE FIX: Use toISOString() directly ---
            // This captures the TRUE UTC timestamp of your local midnight.
            // Example: "01/09/2013 00:00 IST" -> "2013-08-31T18:30:00.000Z"
            // This correctly includes the data points that are at "2013-09-01T00:00:00" in the database.
            
            const startString = startDate.toISOString();
            const endString = endDate.toISOString();

            const filter = new AdvancedFilter(
                this.targetColumn, "And",
                { operator: "GreaterThanOrEqual", value: startString },
                { operator: "LessThanOrEqual", value: endString }
            );
            this.host.applyJsonFilter(filter, "general", "filter", powerbi.FilterAction.merge);
        } else {
            this.host.applyJsonFilter(null, "general", "filter", powerbi.FilterAction.merge);
        }
    }

    public getFormattingModel(): powerbi.visuals.FormattingModel {
        return this.formattingSettingsService.buildFormattingModel(this.formattingSettings);
    }
}
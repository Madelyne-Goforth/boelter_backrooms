export class AccessControl {
    constructor({ inventory, progression, dialogue }) {
        this.inventory = inventory;
        this.progression = progression;
        this.dialogue = dialogue;
    }

    hasAccess(group) {
        if (group === 'student' || group === 'seas') {
            return true;
        }

        return this.progression.isCompleted(`${group}_access`);
    }

    grantAccess(group) {
        this.progression.completePuzzle(
            `${group}_access`
        );
    }

    scan(group) {
        const selected = this.inventory.getSelectedItem();

        if (selected?.id !== 'bruincard') {
            this.dialogue.show(
                ['I should use my BruinCard.'],
                'YOU',
                'INSPECT'
            );

            return false;
        }

        return this.hasAccess(group);
    }

    bindDoors(doors) {
        for (const door of doors) {
            door?.setAccessController?.(this);
        }
    }
}

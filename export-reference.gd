extends SceneTree
## Export the English reference displayed by the game. Run from a prepared game project.

const SHOP_SUPPLIES := preload("res://src/data/equipment_shop_supplies.gd")

func _initialize() -> void:
	call_deferred("_export")

func _export() -> void:
	var args := OS.get_cmdline_user_args()
	if args.size() != 1:
		push_error("Pass one output JSON path after --.")
		quit(1)
		return
	GameText.initialize("en", null, "en", true)
	var archive := LastlightHubScreen.new()
	var classes := _classes()
	var collections := _collections(archive)
	archive.free()
	if classes.size() != 24 or collections.size() != 9 or collections.any(func(row): return row["sections"].is_empty()):
		push_error("Incomplete wiki reference export.")
		quit(1)
		return
	var output := FileAccess.open(args[0], FileAccess.WRITE)
	if output == null:
		push_error("Cannot write wiki reference output.")
		quit(1)
		return
	output.store_string(JSON.stringify({"classes": classes, "collections": collections}, "\t") + "\n")
	output.close()
	print("Exported %d classes and %d collections." % [classes.size(), collections.size()])
	quit()

func _classes() -> Array:
	var result := []
	for hero: Dictionary in RevisionCatalog.data()["classes"]:
		var id: String = hero["id"]
		var displayed := CharacterSelectScreen.hero_data(id)
		var stats := RevisionEquipment.sheet(id, [])
		var facts := [["HP", str(stats["hp"])], ["ATK", str(stats["atk"])], ["DEF", str(stats["def"])],
			["Initiative", str(stats["agl"])], [hero["resource"], "%d / %d" % [hero["start"], hero["cap"]]]]
		for key: String in RevisionCatalog.attributes():
			if stats["attrs"].get(key, 0) != 0:
				facts.append([GuiBuildDetails.label(key), "%d%%" % stats["attrs"][key]])
		var abilities := []
		for skill: Dictionary in RevisionCatalog.abilities(id):
			var key: String = skill["id"]
			var record := GuiBuildDetails.ability_record(key, id)
			var cost: Dictionary = record["cost"]
			var payment := "%d %s" % [cost["amount"], hero["resource"]]
			if cost["amount"] == 0: payment = "Free"
			if cost["kind"] == "add_debt": payment = "Add %d Debt" % cost["amount"]
			if cost["kind"] == "consume_debt": payment = "Clear current Debt after use"
			var targets := {"one_enemy":"One enemy", "all_enemies":"All enemies", "self":"Self"}
			var timing := "Preparation" if record["timing"] == "preparation" else "Normal action"
			var refinement_id: String = GuiBuildDetails.REFINEMENT_ID_BY_ABILITY.get(key, "")
			var refinement := RevisionAbilityCopy.refinement(key)
			if not refinement_id.is_empty(): refinement = "**%s** · %s" % [GuiBuildDetails.name_for(refinement_id), refinement]
			var cooldown: int = int(record["cooldown_turns"])
			abilities.append({"key": key, "title": GuiBuildDetails.name_for(key),
				"facts": [["Cost", payment], ["Cooldown", "%d action%s" % [cooldown, "" if cooldown == 1 else "s"]],
					["Target", targets[record["command_target_rule"]]], ["Timing", timing]],
				"paragraphs": [GameText.text(record["description"]), refinement]})
		var challenge: Dictionary = CharacterSelectScreen.DISCOVERY_CHALLENGE_BY_CHARACTER.get(id, {})
		var discovery := {}
		if not challenge.is_empty():
			var target := 60 if id == "knight" else int(StarterExpeditionObserver.TARGETS.get(id, StandardPlayableClassAdapter.DISCOVERY_CHALLENGE_TARGET_BY_CLASS.get(id, 0)))
			discovery = {"title": GameText.text(challenge["name"]), "rule": GameText.text(challenge["rule"]),
				"target": "%d %s" % [target, GameText.text(challenge["unit"])]}
		result.append({"id": id, "title": GameText.text(hero["name"]), "role": GameText.text(hero["role"]),
			"resource": hero["resource"], "facts": facts, "plan": GameText.text(displayed["description"]),
			"passive": GameText.text(displayed["resource_rule"]), "starters": displayed["starting_ability_ids"],
			"abilities": abilities, "discovery": discovery})
	return result

func _entry(id: String, title: String, effect: String, facts: Array = []) -> Dictionary:
	return {"key": id, "title": GameText.text(title), "paragraphs": Array(effect.split("\n", false)), "facts": facts, "kind": "catalog-entry"}

func _category(slug: String, title: String, summary: String, related: Array, entries: Array, discovered: bool = false) -> Dictionary:
	return {"slug": slug, "title": title, "summary": summary, "keywords": title.to_lower(), "related": related,
		"sections": entries, "discoveryCatalog": discovered}

func _collections(archive: LastlightHubScreen) -> Array:
	var result := []
	var common := []
	for row: Dictionary in RevisionCatalog.data()["common"]:
		common.append(_entry(row["id"], row["name"], GameText.text(row["text"])))
	result.append(_category("common-actions", "Shared combat actions", "Look up the basic commands available across classes.", ["combat", "stats"], common))
	var effects := []
	for id: String in RevisionGuide.EFFECT_TITLES:
		effects.append(_entry(id, RevisionGuide.EFFECT_TITLES[id], GameText.text(RevisionGuide.STATUS[id])))
	for id: String in ["haste", "mark", "foretold", "frailty_curse"]:
		effects.append(_entry(id, GuiBuildDetails.name_for(id), GameText.text(RevisionGuide.STATUS[id])))
	result.append(_category("effect-catalog", "Combat effect glossary", "Read the individual effects and timing rules shown in combat help.", ["effects", "combat"], effects))
	var traits := []
	for id: String in StandardDungeonScreen.ELITE_TRAIT_IDS:
		traits.append(_entry(id, GuiBuildDetails.name_for(id), StandardDungeonScreen.ELITE_TRAIT_ROUTE_EFFECTS[id]))
	result.append(_category("elite-traits", "Elite traits", "Look up encounter modifiers shown in the route preview.", ["combat", "expeditions"], traits))
	var contracts := []
	for row: Dictionary in ExpeditionContractCatalog.ROWS:
		var daily: String = row["copy"] % [row["daily"], "the listed Ranker"] if row["id"] == "class_journey" else row["copy"] % row["daily"]
		var weekly: String = row["copy"] % [row["weekly"], "the listed Ranker"] if row["id"] == "class_journey" else row["copy"] % row["weekly"]
		contracts.append(_entry(row["id"], GuiBuildDetails.name_for(row["metric"]), "**Daily** · %s\n**Weekly** · %s" % [daily, weekly]))
	result.append(_category("contracts", "Contract objectives", "Compare the daily and weekly versions of objectives on the goal board.", ["progression", "lastlight"], contracts))
	var supplies := []
	for id: String in EquipmentProvisions.IDS.slice(1):
		supplies.append(_entry(id, EquipmentProvisions.NAMES[id], LaunchConsumableCatalog.effect_summary(id), [["Town price", "%d Sigils" % EquipmentProvisions.PRICE]]))
	for id: String in SHOP_SUPPLIES.CATALOG:
		var supply: Dictionary = SHOP_SUPPLIES.CATALOG[id]
		supplies.append(_entry(id, supply["name"], supply["copy"], [["Dungeon shop price", "%d Sigils" % supply["price"]]]))
	result.append(_category("supplies", "Supplies", "Compare town provisions and dungeon shop consumables by effect and listed price.", ["lastlight", "expeditions"], supplies))
	result.append(_category("augments", "Augments", "Look up run bonuses and the effects offered at each development stage.", ["expeditions", "rankers"], _augments()))
	result.append(_category("relics", "Relics", "Look up effects, compatible Rankers, and durability shown on carried relics.", ["expeditions", "equipment"], _relics(archive), true))
	result.append(_category("named-gear", "Gear and sets", "Look up equipment effects, named gear, set pieces, and equipped-piece bonuses.", ["equipment", "workshop"], _gear(archive), true))
	var foes := []
	for id: String in LaunchCollectionCatalog.ENTRIES["bestiary"]:
		foes.append(_entry(id, archive._collection_entry_name(id), archive._codex_effect_copy(id)))
	result.append(_category("bestiary", "Bestiary", "Read the in-game Archives entries for foes you have encountered.", ["combat", "lastlight"], foes, true))
	return result

func _augments() -> Array:
	var result := []
	for id: String in EquipmentAugmentRuntime.IDS:
		var entry := _entry(id, EquipmentAugmentRuntime.NAMES[id], GameText.text(RevisionRunBonuses.augment_copy(id)),
			[["Category", EquipmentAugmentRuntime.CATEGORY[id]]])
		var items: Array[String] = []
		for branch: String in EquipmentAugmentRuntime.BRANCHES[id]:
			items.append("**%s** · %s" % [GuiBuildDetails.name_for(branch), GameText.text(RevisionRunBonuses.branch_copy(id, branch))])
		var ascended: Array = EquipmentAscendedAugments.BRANCHES[id]
		for index in ascended.size():
			items.append("**%s** · %s" % [GuiBuildDetails.name_for(ascended[index]), GameText.text(RevisionRunBonuses.ascended_copy(id, index))])
		entry["items"] = items
		result.append(entry)
	return result

func _relics(archive: LastlightHubScreen) -> Array:
	var owners := {}
	for hero: Dictionary in RevisionCatalog.data()["classes"]:
		for id: String in EquipmentRelicCollection.CLASSES.ids(hero["id"]): owners[id] = hero["id"]
	for owner: String in EquipmentRelicCollection.ORIGINAL_CLASSES:
		owners[EquipmentRelicCollection.ORIGINAL_CLASSES[owner]] = owner
	var result := []
	for id: String in LaunchCollectionCatalog.ENTRIES["relic_collection"]:
		var owner: String = owners.get(id, "")
		var facts := [["Ranker", GuiBuildDetails.name_for(owner) if not owner.is_empty() else "Any"],
			["Rarity", EquipmentRelicCollection.quality(id).capitalize()], ["Runs", str(EquipmentRelicCollection.durability(id))]]
		var effect := archive._codex_effect_copy(id)
		if not owner.is_empty() and not EquipmentRelicCollection.CLASSES.definition(id).is_empty():
			effect = GameText.text(RevisionRunBonuses.relic_copy(id, owner))
		result.append(_entry(id, archive._collection_entry_name(id), effect, facts))
	return result

func _gear(archive: LastlightHubScreen) -> Array:
	var result := []
	var seen := {}
	for id: String in LaunchCollectionCatalog.ENTRIES["equipment_armory"]:
		seen[id] = true
		result.append(_entry(id, archive._collection_entry_name(id), archive._codex_effect_copy(id)))
	var named: Dictionary = JSON.parse_string(FileAccess.get_file_as_string(RevisionNamedCatalog.PATH))
	for row: Dictionary in named["sets"]:
		var lines: Array[String] = []
		if row.has("mark"): lines.append("**Boss Mark** · " + GameText.text(row["mark"]))
		for count: String in row["thresholds"]:
			lines.append("**%s pieces** · %s" % [count, GameText.text(row["thresholds"][count])])
		for slot: String in row.get("pieces", {}):
			lines.append("**%s** · %s" % [GuiEquipmentArt.slot_name(slot), GameText.text(row["pieces"][slot])])
		var entry := _entry(row["id"], row["name"], GameText.text(row.get("description", "")), _ranker_fact(row))
		entry["items"] = lines
		result.append(entry)
	for row: Dictionary in named["uniques"]:
		if seen.has(row["id"]): continue
		var facts := _ranker_fact(row)
		facts.append(["Slot", GuiEquipmentArt.slot_name(row["slot"])])
		result.append(_entry(row["id"], row["name"], row["description"], facts))
	for id: String in named["signatures"]:
		if not seen.has(id): result.append(_entry(id, GuiBuildDetails.name_for(id), named["signatures"][id]["description"]))
	return result

func _ranker_fact(row: Dictionary) -> Array:
	var ranker: String = row.get("ranker", "")
	return [["Ranker", "Any" if ranker.is_empty() else GuiBuildDetails.name_for(ranker)]]

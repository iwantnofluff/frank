-- Phase 221 — Paid Campaign's Principles as the agency's own list, in its
-- order (decided directly, 15 Dec 2026): The Fear Factor to Heuristics.
-- Replaces the 19 from Reciprocity to Halo Effect, which no ad had chosen
-- (checked on staging and live): in every Paid Campaign type still on its
-- default, and every Paid Campaign project's Principles.

-- The default, read before it changes: the types still on it, then the
-- default itself, rewritten with the new list.
update project_types
set columns = jsonb_set(columns, '{added,new:principles,options}', '[{"value":"the_fear_factor","label":"The Fear Factor"},{"value":"ego_morphing","label":"Ego Morphing"},{"value":"transfer","label":"Transfer"},{"value":"the_bandwagon_effect","label":"The Bandwagon Effect"},{"value":"the_means_end_chain","label":"The Means-End Chain"},{"value":"the_transtheoretical_model","label":"The Transtheoretical Model"},{"value":"the_inoculation_theory","label":"The Inoculation Theory"},{"value":"belief_re_ranking","label":"Belief Re-ranking"},{"value":"elaboration_likelihood_model","label":"Elaboration Likelihood Model"},{"value":"the_6_weapons_of_influence","label":"The 6 Weapons of Influence"},{"value":"message_organization","label":"Message Organization"},{"value":"examples_v_statistics","label":"Examples V Statistics"},{"value":"message_sideness","label":"Message Sideness"},{"value":"repetition_and_redundancy","label":"Repetition and Redundancy"},{"value":"rhetorical_questions","label":"Rhetorical Questions"},{"value":"evidence","label":"Evidence"},{"value":"heuristics","label":"Heuristics"}]'::jsonb)
where delivery = 'scheduled' and name = 'Paid Campaign' and columns = paid_campaign_columns();

do $$
begin
  execute format(
    'create or replace function paid_campaign_columns() returns jsonb language sql immutable as %L',
    'select ' || quote_literal(jsonb_set(paid_campaign_columns(), '{added,new:principles,options}', '[{"value":"the_fear_factor","label":"The Fear Factor"},{"value":"ego_morphing","label":"Ego Morphing"},{"value":"transfer","label":"Transfer"},{"value":"the_bandwagon_effect","label":"The Bandwagon Effect"},{"value":"the_means_end_chain","label":"The Means-End Chain"},{"value":"the_transtheoretical_model","label":"The Transtheoretical Model"},{"value":"the_inoculation_theory","label":"The Inoculation Theory"},{"value":"belief_re_ranking","label":"Belief Re-ranking"},{"value":"elaboration_likelihood_model","label":"Elaboration Likelihood Model"},{"value":"the_6_weapons_of_influence","label":"The 6 Weapons of Influence"},{"value":"message_organization","label":"Message Organization"},{"value":"examples_v_statistics","label":"Examples V Statistics"},{"value":"message_sideness","label":"Message Sideness"},{"value":"repetition_and_redundancy","label":"Repetition and Redundancy"},{"value":"rhetorical_questions","label":"Rhetorical Questions"},{"value":"evidence","label":"Evidence"},{"value":"heuristics","label":"Heuristics"}]'::jsonb)::text) || '::jsonb'
  );
end $$;

update custom_columns set options = '[{"value":"the_fear_factor","label":"The Fear Factor"},{"value":"ego_morphing","label":"Ego Morphing"},{"value":"transfer","label":"Transfer"},{"value":"the_bandwagon_effect","label":"The Bandwagon Effect"},{"value":"the_means_end_chain","label":"The Means-End Chain"},{"value":"the_transtheoretical_model","label":"The Transtheoretical Model"},{"value":"the_inoculation_theory","label":"The Inoculation Theory"},{"value":"belief_re_ranking","label":"Belief Re-ranking"},{"value":"elaboration_likelihood_model","label":"Elaboration Likelihood Model"},{"value":"the_6_weapons_of_influence","label":"The 6 Weapons of Influence"},{"value":"message_organization","label":"Message Organization"},{"value":"examples_v_statistics","label":"Examples V Statistics"},{"value":"message_sideness","label":"Message Sideness"},{"value":"repetition_and_redundancy","label":"Repetition and Redundancy"},{"value":"rhetorical_questions","label":"Rhetorical Questions"},{"value":"evidence","label":"Evidence"},{"value":"heuristics","label":"Heuristics"}]'::jsonb
where project_id in (select id from projects where type = 'Paid Campaign' and delivery = 'scheduled')
  and label = 'Principles' and type = 'multi_select';

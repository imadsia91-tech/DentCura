import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Card, ScreenContainer } from '../components/ui';
import { colors } from '../theme/colors';
import { spacing } from '../theme/spacing';
import { type } from '../theme/typography';

const SECTIONS: [string, string][] = [
  [
    'Tableau de bord',
    "Les compteurs montrent les patients, les consultations du jour, la salle d'attente, les recettes et dépenses du jour et du mois, les dettes des patients et les travaux de laboratoire.\n" +
      "• L'agenda des 7 prochains jours se fait défiler horizontalement ; chaque jour montre ses rendez-vous et ses dates de suivi.\n" +
      '• « Suivis à traiter » liste les contrôles dont la date approche ou est dépassée.',
  ],
  [
    "Salle d'attente",
    "Les patients du jour : qui attend, qui est en consultation, qui a terminé.\n" +
      '• Les rendez-vous du jour sans arrivée enregistrée apparaissent en haut : appuyez pour les accueillir.\n' +
      '• « + Check-in » ajoute un patient venu sans rendez-vous ; activez « Urgent » pour le faire passer en priorité.\n' +
      '• « Appeler » démarre sa consultation — un seul patient à la fois peut être « en consultation ». « Terminer » le marque fait.\n' +
      '• Enregistrer une consultation pour ce patient le retire automatiquement de la file.',
  ],
  [
    'Rendez-vous',
    "Liste filtrable par statut (planifié, terminé, manqué, annulé) et recherche par patient ou motif.\n" +
      '• « + Nouveau rendez-vous » : choisissez le patient, la date, l\'heure et la durée.\n' +
      "• L'application prévient en cas de chevauchement avec un autre rendez-vous, mais vous laisse continuer si besoin.\n" +
      '• Un rendez-vous « planifié » dont l\'heure est passée s\'affiche automatiquement « manqué ».',
  ],
  [
    'Patients',
    "Chaque patient a une fiche : identité, coordonnées, groupe sanguin, assurance, allergies, antécédents, une photo, l'historique du poids, ses consultations et ses pièces jointes (radios, comptes rendus — photo ou PDF).\n" +
      '• « Archiver » masque un patient de la liste sans perdre son historique ; activez « Afficher les archivés » pour le retrouver.\n' +
      '• Un patient qui a un historique (consultations, rendez-vous, commandes de laboratoire) ne peut pas être supprimé : archivez-le.',
  ],
  [
    'Consultations',
    "Depuis la fiche d'un patient : « + Nouvelle consultation ».\n" +
      '• Remplissez motif, symptômes, examen clinique, constantes (température, tension, pouls, SpO2, glycémie, poids, taille), diagnostic et actes réalisés.\n' +
      '• Indiquez les honoraires et le mode de paiement : un reçu est créé et encaissé automatiquement.\n' +
      '• Modifier les honoraires met à jour le reçu ; les mettre à zéro le supprime.',
  ],
  [
    'Laboratoire',
    'Pour les travaux envoyés au prothésiste : couronnes, bridges, prothèses…\n' +
      '• « + Nouvelle commande » : patient, dent (optionnel), type de travail, laboratoire, date prévue, prix.\n' +
      '• Faites avancer le statut : à envoyer → envoyé → reçu → posé.\n' +
      "• Une commande « envoyée » dont la date prévue est dépassée s'affiche « en retard ».",
  ],
  [
    'Factures et dettes',
    "L'onglet « Factures » liste tous les reçus et factures ; l'onglet « Dettes » liste les patients qui doivent encore de l'argent.\n" +
      '• Ouvrez une facture pour voir son détail et ajouter un paiement partiel.\n' +
      '• Depuis la fiche d\'un patient endetté, « Encaisser » règle d\'abord ses factures les plus anciennes.',
  ],
  [
    'Trésorerie',
    'Espèces en caisse, net du jour, recettes et dépenses du mois, et le journal des 30 derniers jours.\n' +
      '• « + Écriture » ajoute à la main une recette ou une dépense (loyer, salaires, fournitures…).\n' +
      '• Les écritures automatiques (venant d\'une consultation ou d\'un paiement) se corrigent depuis leur source, pas ici.\n' +
      '• « Clôturer la caisse » enregistre le montant compté en fin de journée et l\'écart avec le montant attendu.',
  ],
  [
    'Rappels patients (WhatsApp)',
    "Liste les rendez-vous à venir et les contrôles de suivi à rappeler.\n" +
      '• « Envoyer sur WhatsApp » ouvre WhatsApp avec le message déjà écrit : il ne reste qu\'à appuyer sur Envoyer.\n' +
      "• Un message marqué « envoyé » peut être annulé s'il n'est pas parti.\n" +
      '• Les modèles de message se modifient dans Paramètres.',
  ],
  [
    'Paramètres',
    "• Cabinet : nom, praticien, spécialité, numéro d'ordre, téléphone.\n" +
      '• Facturation : devise et taux de TVA.\n' +
      "• Rappels : indicatif pays, délai avant de rappeler un suivi, et les modèles de message WhatsApp.\n" +
      '• Tarif des actes : ajoutez vos actes et leurs prix ; appuyez sur un acte pour l\'activer ou le désactiver.',
  ],
];

export default function GuideScreen() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <ScreenContainer>
      {SECTIONS.map(([title, body], i) => {
        const expanded = open === i;
        return (
          <Card key={title} style={{ marginBottom: spacing.sm }}>
            <Pressable onPress={() => setOpen(expanded ? null : i)} style={styles.header}>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.chevron}>{expanded ? '−' : '+'}</Text>
            </Pressable>
            {expanded ? <Text style={styles.body}>{body}</Text> : null}
          </Card>
        );
      })}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { ...type.base, fontWeight: '700', color: colors.title },
  chevron: { ...type.lg, color: colors.primary },
  body: { ...type.sm, color: colors.textSecondary, textTransform: 'none', lineHeight: 21, marginTop: spacing.md },
});

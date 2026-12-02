import { memo, useEffect, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { router, useLocalSearchParams } from "expo-router";
import { Button, Label, palettes, useUI } from "../components/ui";
import type { Meal } from "../lib/companion";

type Palette = (typeof palettes)[keyof typeof palettes];

// The scrollable body has no subscription to the synchronization context.
// A network refresh can update the footer without remounting this native view.
const RecipeBody = memo(function RecipeBody({meal, baseUrl, p, ingredientsTitle, preparationTitle}: {
  meal: Meal;
  baseUrl?: string;
  p: Palette;
  ingredientsTitle: string;
  preparationTitle: string;
}) {
  const card = { ...styles.card, backgroundColor: p.card, borderColor: p.border };
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator
      keyboardShouldPersistTaps="handled"
    >
      {!!baseUrl && !!meal.image && <Image source={{uri:baseUrl+meal.image}} style={[styles.image,{backgroundColor:p.card}]} />}
      <Text style={[styles.title,{color:p.fg}]}>{meal.title}</Text>
      <Text style={[styles.body,{color:p.muted}]}>{meal.description}</Text>
      <View style={card}>
        <Text style={[styles.heading,{color:p.fg}]}>{ingredientsTitle}</Text>
        {meal.ingredients.map((i,n)=><Text key={n} style={[styles.body,{color:p.fg}]}>{i.quantity} {i.unit} · {i.name}</Text>)}
      </View>
      <View style={card}>
        <Text style={[styles.heading,{color:p.fg}]}>{preparationTitle}</Text>
        {meal.steps.map((step,n)=><View key={n} style={styles.step}><Text style={[styles.number,{color:p.accent}]}>{n+1}</Text><Text style={[styles.body,{color:p.fg,flex:1}]}>{step}</Text></View>)}
      </View>
    </ScrollView>
  );
});

function closeRecipe() {
  if (router.canGoBack()) router.back();
  else router.replace("/meals");
}

function RecipeScreen({id}:{id:string}) {
  const {p,t,state,view,mutate}=useUI();
  const live=view.meals.find(m=>m.id===id);
  // Keep the content of an open recipe stable across synchronizations.
  const [opened,setOpened]=useState<Meal|undefined>(()=>live);
  useEffect(()=>{if(!opened&&live)setOpened(live);},[opened,live]);

  return <SafeAreaView style={[styles.screen,{backgroundColor:p.bg}]}>
    <View style={styles.header}>
      <Button title={t("Fermer")} icon="arrow-back" secondary onPress={closeRecipe}/>
    </View>
    {opened ? <RecipeBody meal={opened} baseUrl={state.pair?.baseUrl} p={p} ingredientsTitle={t("Ingrédients")} preparationTitle={t("Préparation")}/> : <View style={styles.empty}><Label muted>{t("Aucune recette synchronisée")}</Label></View>}
    {opened&&live&&<View style={[styles.footer,{borderTopColor:p.border,backgroundColor:p.bg}]}>
      <Button title={t(live.cooked?"Remettre dans mes choix":"Marquer comme cuisiné")} icon="checkmark" onPress={()=>{mutate({kind:"meal.set",itemId:live.id,cooked:!live.cooked});closeRecipe();}}/>
    </View>}
  </SafeAreaView>;
}

export default function RecipeRoute() {
  const params=useLocalSearchParams<{id?:string|string[]}>();
  const id=typeof params.id==="string"?params.id:"";
  return <RecipeScreen key={id} id={id}/>;
}

const styles=StyleSheet.create({
  screen:{flex:1},
  header:{paddingHorizontal:20,paddingTop:10,paddingBottom:8},
  scroll:{flex:1},
  content:{paddingHorizontal:20,paddingTop:12,paddingBottom:28,gap:16},
  footer:{paddingHorizontal:20,paddingTop:10,paddingBottom:12,borderTopWidth:1},
  image:{width:"100%",height:210,borderRadius:20},
  title:{fontSize:30,fontWeight:"800",lineHeight:38},
  heading:{fontSize:20,fontWeight:"700"},
  body:{fontSize:16,lineHeight:24},
  number:{fontSize:19,fontWeight:"800"},
  step:{flexDirection:"row",gap:12,alignItems:"flex-start"},
  card:{borderRadius:22,borderWidth:1,padding:16,gap:12},
  empty:{flex:1,padding:20},
});
